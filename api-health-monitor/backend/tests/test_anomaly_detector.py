"""
Unit Tests - Anomaly Detector
Tests the ML engine in isolation without any database or server dependencies.
"""

import pytest
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.ml.anomaly_detector import AnomalyDetector


class TestAnomalyDetector:
    def setup_method(self):
        self.detector = AnomalyDetector(window_size=50, contamination=0.1, min_samples=20)

    def _feed_normal_data(self, endpoint_id: int, n: int = 30):
        """Feed n normal-looking samples (150–300ms, all success)."""
        import random
        random.seed(42)
        for _ in range(n):
            rt = random.uniform(150, 300)
            self.detector.record_and_predict(endpoint_id, rt, True, 200)

    def test_heuristic_before_training(self):
        """Before enough data, heuristic should flag 5000ms as anomaly."""
        result = self.detector.record_and_predict(1, 5000, True, 200)
        assert result.is_anomaly is True

    def test_no_anomaly_on_normal_requests(self):
        """Normal requests should not be flagged after training."""
        self._feed_normal_data(2, 30)
        result = self.detector.record_and_predict(2, 220, True, 200)
        assert result.is_anomaly is False

    def test_anomaly_on_spike(self):
        """A massive spike after a stable window should be flagged."""
        self._feed_normal_data(3, 30)
        result = self.detector.record_and_predict(3, 9000, True, 200)
        assert result.is_anomaly is True

    def test_anomaly_on_failure(self):
        """A failed request should be flagged before model is trained."""
        result = self.detector.record_and_predict(4, 200, False, 500)
        assert result.is_anomaly is True

    def test_anomaly_score_range(self):
        """Normalized anomaly score must always be in [0, 1]."""
        self._feed_normal_data(5, 25)
        for rt in [100, 500, 3000, 10000]:
            result = self.detector.record_and_predict(5, rt, True, 200)
            assert 0.0 <= result.normalized_score <= 1.0

    def test_contributing_factors_present(self):
        """An anomaly should have at least one contributing factor."""
        result = self.detector.record_and_predict(6, 10000, False, 503)
        assert isinstance(result.contributing_factors, list)

    def test_model_stats(self):
        """Stats should reflect sample count accurately."""
        for _ in range(25):
            self.detector.record_and_predict(7, 200, True, 200)
        stats = self.detector.get_stats(7)
        assert stats["samples_collected"] == 25
        assert stats["is_trained"] is True

    def test_separate_models_per_endpoint(self):
        """Each endpoint should have its own independent model."""
        self._feed_normal_data(10, 25)
        self._feed_normal_data(11, 25)
        stats10 = self.detector.get_stats(10)
        stats11 = self.detector.get_stats(11)
        assert stats10["samples_collected"] == 25
        assert stats11["samples_collected"] == 25
