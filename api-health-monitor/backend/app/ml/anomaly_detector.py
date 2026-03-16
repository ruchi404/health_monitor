"""
ML-Based Anomaly Detection Engine
Uses Isolation Forest to detect abnormal API behavior
Author: Paryul Jain
"""

import numpy as np
import logging
from typing import Tuple, Optional
from collections import deque
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
from dataclasses import dataclass, field

logger = logging.getLogger(__name__)


@dataclass
class AnomalyResult:
    is_anomaly: bool
    anomaly_score: float          # Raw score from Isolation Forest
    normalized_score: float       # 0.0 (normal) to 1.0 (highly anomalous)
    contributing_factors: list[str] = field(default_factory=list)
    confidence: float = 0.0


class AnomalyDetector:
    """
    Isolation Forest-based anomaly detector.
    
    Maintains a rolling window of metrics per endpoint and retrains
    periodically as new data arrives. Features used:
    - response_time_ms
    - is_success (0/1)
    - rolling_error_rate
    - response_time_zscore (deviation from endpoint baseline)
    """

    def __init__(self, window_size: int = 50, contamination: float = 0.1, min_samples: int = 20):
        self.window_size = window_size
        self.contamination = contamination
        self.min_samples = min_samples

        # Per-endpoint state
        self._windows: dict[int, deque] = {}
        self._models: dict[int, IsolationForest] = {}
        self._scalers: dict[int, StandardScaler] = {}
        self._is_trained: dict[int, bool] = {}

    def _get_window(self, endpoint_id: int) -> deque:
        if endpoint_id not in self._windows:
            self._windows[endpoint_id] = deque(maxlen=self.window_size)
        return self._windows[endpoint_id]

    def _extract_features(self, window: deque) -> np.ndarray:
        """Convert raw metric dicts into numpy feature matrix."""
        rows = []
        response_times = [r["response_time_ms"] for r in window]
        mean_rt = np.mean(response_times) if response_times else 1.0
        std_rt = np.std(response_times) if len(response_times) > 1 else 1.0

        for i, record in enumerate(window):
            rt = record["response_time_ms"]
            success = 1.0 if record["is_success"] else 0.0
            
            # Rolling error rate (last 10 samples)
            recent_start = max(0, i - 10)
            recent = list(window)[recent_start:i + 1]
            error_rate = 1.0 - (sum(r["is_success"] for r in recent) / len(recent))
            
            # Z-score of response time
            rt_zscore = (rt - mean_rt) / (std_rt + 1e-8)

            rows.append([rt, success, error_rate, rt_zscore])

        return np.array(rows, dtype=np.float32)

    def _train(self, endpoint_id: int):
        """Train / retrain the Isolation Forest on current window."""
        window = self._get_window(endpoint_id)
        if len(window) < self.min_samples:
            return

        X = self._extract_features(window)

        scaler = StandardScaler()
        X_scaled = scaler.fit_transform(X)

        model = IsolationForest(
            n_estimators=100,
            contamination=self.contamination,
            random_state=42,
            n_jobs=-1,
        )
        model.fit(X_scaled)

        self._models[endpoint_id] = model
        self._scalers[endpoint_id] = scaler
        self._is_trained[endpoint_id] = True
        logger.debug(f"Retrained model for endpoint {endpoint_id} on {len(window)} samples")

    def record_and_predict(
        self,
        endpoint_id: int,
        response_time_ms: float,
        is_success: bool,
        status_code: Optional[int] = None,
    ) -> AnomalyResult:
        """
        Record a new metric, update the rolling window,
        and return an anomaly prediction.
        """
        window = self._get_window(endpoint_id)
        window.append({
            "response_time_ms": response_time_ms,
            "is_success": is_success,
            "status_code": status_code,
        })

        # Retrain every 10 new samples once we have enough data
        if len(window) >= self.min_samples and len(window) % 10 == 0:
            self._train(endpoint_id)

        if not self._is_trained.get(endpoint_id, False):
            # Not enough data yet — use heuristic rules
            return self._heuristic_check(response_time_ms, is_success)

        # Predict on the latest single data point
        recent = list(window)
        response_times = [r["response_time_ms"] for r in recent]
        mean_rt = np.mean(response_times)
        std_rt = np.std(response_times) + 1e-8

        recent_error_rate = 1.0 - (
            sum(r["is_success"] for r in recent[-10:]) / min(10, len(recent))
        )
        rt_zscore = (response_time_ms - mean_rt) / std_rt

        feature = np.array([[response_time_ms, float(is_success), recent_error_rate, rt_zscore]], dtype=np.float32)
        feature_scaled = self._scalers[endpoint_id].transform(feature)

        raw_score = self._models[endpoint_id].score_samples(feature_scaled)[0]
        prediction = self._models[endpoint_id].predict(feature_scaled)[0]

        # Isolation Forest: score closer to 0 = anomaly, negative = strong anomaly
        # Normalize to 0–1 range where 1 = most anomalous
        normalized_score = max(0.0, min(1.0, (-raw_score + 0.5) / 1.0))

        is_anomaly = prediction == -1

        # Determine contributing factors
        factors = []
        if response_time_ms > mean_rt + 2 * std_rt:
            factors.append(f"High response time ({response_time_ms:.0f}ms vs avg {mean_rt:.0f}ms)")
        if not is_success:
            factors.append(f"Request failed (status {status_code})")
        if recent_error_rate > 0.2:
            factors.append(f"Elevated error rate ({recent_error_rate*100:.1f}%)")

        return AnomalyResult(
            is_anomaly=is_anomaly,
            anomaly_score=float(raw_score),
            normalized_score=round(normalized_score, 4),
            contributing_factors=factors,
            confidence=round(normalized_score, 2),
        )

    def _heuristic_check(self, response_time_ms: float, is_success: bool) -> AnomalyResult:
        """Simple threshold-based check before model is trained."""
        is_anomaly = response_time_ms > 3000 or not is_success
        score = min(1.0, response_time_ms / 5000.0)
        return AnomalyResult(
            is_anomaly=is_anomaly,
            anomaly_score=0.0,
            normalized_score=round(score, 4),
            contributing_factors=["Heuristic check (model warming up)"] if is_anomaly else [],
            confidence=0.5,
        )

    def get_stats(self, endpoint_id: int) -> dict:
        """Return training stats for an endpoint."""
        window = self._get_window(endpoint_id)
        return {
            "samples_collected": len(window),
            "is_trained": self._is_trained.get(endpoint_id, False),
            "window_capacity": self.window_size,
            "min_samples_required": self.min_samples,
        }


# Singleton instance
detector = AnomalyDetector()
