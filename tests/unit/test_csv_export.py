import codecs
import csv
import io
from urllib.parse import unquote

import pytest

from app.api.export import COLUMNS, _cell, _csv, _filename


@pytest.mark.parametrize(("source", "label"), [("ai", "AI"), ("rules_only", "Keywords"), ("needs_person", "By hand")])
def test_ranked_csv(source, label):
    row = dict(name="  =Công, An", title="Dev (person@example.com) https://example.test/cv",
               years=0, fit=None, short="Excel", musts=2, met=1, decision="hold", shortlisted=True,
               screened_by=source)
    data = _csv([row, {**row, "name": "@Example", "title": "+84 912 345 678"}])
    assert data.startswith(codecs.BOM_UTF8)
    assert "example." not in data.decode() and "912" not in data.decode()
    table = list(csv.reader(io.StringIO(data.decode("utf-8-sig"))))
    assert table[0] == list(COLUMNS)
    assert table[1] == ["1", "'=Công, An", "Dev ([hidden]) [hidden]", "0", "", "Meets 1 of 2 must-haves. Short: Excel",
                        "1 of 2", label, "Hold", "Yes", "", ""]
    assert table[2][:3] == ["2", "'@Example", "[hidden]"]

@pytest.mark.parametrize("contact", ["+84 912\n345 678", "Jane＠example．com", "example.net/portfolio"])
def test_normalize_contacts_in_cells_and_download_name(contact):
    assert _cell("Candidate " + contact) == "Candidate [hidden]"
    assert unquote(_filename(contact)).startswith("[hidden] ")
