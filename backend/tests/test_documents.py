import pytest

from app.services.documents import chunk_text, extract_text


def test_extract_txt_and_clean_whitespace():
    assert extract_text("notes.txt", b"Revenue   grew\n\n\n steadily") == "Revenue grew\n\n steadily"


def test_csv_extraction():
    assert extract_text("data.csv", b"name,value\nNorth,12\n") == "name | value\nNorth | 12"


def test_unsupported_and_empty_files():
    with pytest.raises(ValueError, match="Unsupported"):
        extract_text("image.png", b"x")
    with pytest.raises(ValueError, match="empty"):
        extract_text("blank.txt", b"")


def test_chunks_respect_size_and_overlap():
    text = "0123456789 " * 10
    chunks = chunk_text(text, 30, 5)
    assert len(chunks) > 1
    assert all(len(chunk) <= 30 for chunk in chunks)
    with pytest.raises(ValueError):
        chunk_text("x", 10, 10)
