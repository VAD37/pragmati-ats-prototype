"""givenName (web/src/ui/givenName.ts): the word after "Email". Runs the TypeScript file with node (type stripping)."""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CASES = {
    "Trịnh Khánh Thảo": "Thảo", "Trinh Mai Lan": "Lan", "Bui Thi Van": "Van", "Nguyễn Diệu Hương": "Hương",
    "Clara Nguyen": "Clara", "Leon Phan": "Leon", "Olivia Hartley": "Olivia", "Đặng Khánh Lâm": "Lâm",
    "José García": "José", "Jérôme Dupont": "Jérôme", "Renée Martin": "Renée", "Phương Linh Trần": "Phương", "Anh Nguyễn": "Anh",
}


def test_given_name():
    src = "import { givenName } from './web/src/ui/givenName.ts'; const c = JSON.parse(process.argv[1]); console.log(JSON.stringify(Object.keys(c).map((n) => givenName(n))));"
    out = subprocess.run(["node", "--no-warnings", "--input-type=module", "-e", src, json.dumps(CASES, ensure_ascii=False)], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    assert dict(zip(CASES, json.loads(out))) == CASES
