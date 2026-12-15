from ai_companion.core.helpers import clean_env_var


def test_removes_non_printable_characters_and_control_whitespace():
    value = "  api\tkey\r\n\x00"

    assert clean_env_var(value) == "  apikey"


def test_preserves_printable_characters_and_spaces():
    value = " api key / value "
    assert clean_env_var(value) == value
