from datetime import time

from ai_companion.modules.schedules.context_generation import ScheduleContextGenerator


def test_parse_time_range_returns_start_and_end_times():
    start, end = ScheduleContextGenerator._parse_time_range("23:00-06:00")

    assert start == time(23, 0)
    assert end == time(6, 0)


def test_get_schedule_for_known_day_returns_schedule():
    schedule = ScheduleContextGenerator.get_schedule_for_day(0)

    assert "06:00-07:00" in schedule
    assert "Morning run" in schedule["06:00-07:00"]


def test_get_schedule_for_unknown_day_returns_empty_schedule():
    assert ScheduleContextGenerator.get_schedule_for_day(7) == {}
