import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from cbt.question_parsers import parse_questions
from cbt.answer_parsers import parse_answers
from cbt.markers import find_options


def qs(text, parser=None):
    r, name, _ = parse_questions(text, parser)
    return r.questions, name


def test_q_prefix_letter_options():
    t = "Q1. What is 2+2?\nA) 3\nB) 4\nC) 5\nD) 6\nQ2. Capital of India?\nA) Delhi\nB) Mumbai\nC) Pune\nD) Goa"
    q, name = qs(t)
    assert len(q) == 2 and q[0].options == ["3", "4", "5", "6"] and q[1].text == "Capital of India?"


def test_plain_numbering_paren_options_inline():
    t = "1. Water formula?\n(A) H2O (B) CO2 (C) NaCl (D) O2\n2. Sun is a?\n(A) Planet (B) Star (C) Moon (D) Comet\n"
    q, _ = qs(t)
    assert [len(x.options) for x in q] == [4, 4] and q[0].options[0] == "H2O"


def test_numeric_options_same_style_as_questions():
    t = ("1. First question?\n1. aa\n2. bb\n3. cc\n4. dd\n"
         "2. Second question?\n1. ee\n2. ff\n3. gg\n4. hh\n"
         "3. Third?\n1. ii\n2. jj\n3. kk\n4. ll\n")
    q, _ = qs(t)
    assert len(q) == 3 and all(len(x.options) == 4 for x in q) and q[1].options[0] == "ee"


def test_hindi_english_mixed_circled_and_hindi_markers():
    t = ("प्रश्न 1. भारत की राजधानी क्या है? What is the capital?\n① दिल्ली ② मुंबई ③ चेन्नई ④ कोलकाता\n"
         "प्रश्न 2. सूर्य एक ______ है।\n(क) ग्रह (ख) तारा (ग) उपग्रह (घ) धूमकेतु\n"
         "प्रश्न 3. Largest ocean?\n(a) Pacific (b) Atlantic (c) Indian (d) Arctic")
    q, name = qs(t)
    assert len(q) == 3
    assert q[0].options[0] == "दिल्ली" and q[1].options[1] == "तारा" and q[2].options[0] == "Pacific"


def test_devanagari_digits_question_numbers():
    t = "१. पहला प्रश्न?\n(1) अ (2) ब (3) स (4) द\n२. दूसरा प्रश्न?\n(1) अ (2) ब (3) स (4) द"
    q, _ = qs(t)
    assert [x.number for x in q] == [1, 2]


def test_instruction_list_ignored_and_sections():
    t = ("Instructions\n1. Do not cheat\n2. Each question carries 1 mark\n3. Time 60 min\n"
         "Section A\n1) Q one?\nA. a\nB. b\nC. c\nD. d\n2) Q two?\nA. a\nB. b\nC. c\nD. d\n")
    q, _ = qs(t)
    assert len(q) == 2 and q[0].text == "Q one?" and q[0].section == "Section A"


def test_auto_detect_prefers_correct_profile():
    t = "".join(f"Q.{i} Question {i}?\n(A) a (B) b (C) c (D) d\n" for i in range(1, 6))
    q, name = qs(t)
    assert len(q) == 5 and name == "prefixed"


def test_unnumbered_fallback():
    t = "Capital of France?\n(a) Paris\n(b) Rome\n(c) Oslo\n(d) Bern\nLargest planet?\n(a) Earth\n(b) Jupiter\n(c) Mars\n(d) Venus\n"
    q, name = qs(t, "chain")
    assert len(q) == 2 and q[1].options[1] == "Jupiter"


def test_page_furniture_removed():
    pages = ["EXAM 2024\nQ1. a?\nA) 1\nB) 2\nC) 3\nD) 4\nPage 1 of 3",
             "EXAM 2024\nQ2. b?\nA) 1\nB) 2\nC) 3\nD) 4\nPage 2 of 3",
             "EXAM 2024\nQ3. c?\nA) 1\nB) 2\nC) 3\nD) 4\nPage 3 of 3"]
    q, _ = qs("\f".join(pages))
    assert len(q) == 3 and q[0].options[3] == "4"


def test_multiline_option_and_wrapped_question():
    t = "Q1. This is a long question that\nwraps over two lines?\nA) first option\ncontinues here\nB) second\nC) third\nD) fourth"
    q, _ = qs(t)
    assert q[0].text.endswith("two lines?") and q[0].options[0] == "first option continues here"


def test_find_options_lowercase_dot():
    q, o = find_options("Pick one\na. x\nb. y\nc. z")
    assert o == ["x\n", "y\n", "z"] or [s.strip() for s in o] == ["x", "y", "z"]


# ---- answer keys
def test_key_pairs_many_styles():
    for t in ["1. A 2. B 3. C 4. D", "1-A 2-B 3-C 4-D", "Q1: (a) Q2: (b) Q3: (c) Q4: (d)",
              "1) 1 2) 2 3) 3 4) 4", "1 ① 2 ② 3 ③ 4 ④", "1.क 2.ख 3.ग 4.घ", "1 (A)\n2 (B)\n3 (C)\n4 (D)"]:
        r, _, _ = parse_answers(t)
        assert r.answers == {"1": "A", "2": "B", "3": "C", "4": "D"}, t


def test_key_columns_table():
    t = "Q.No\n1\n2\n3\n4\n5\nAns\nC\nA\nB\nD\nA"
    r, name, _ = parse_answers(t)
    assert r.answers == {"1": "C", "2": "A", "3": "B", "4": "D", "5": "A"}


def test_key_columns_two_blocks_row_form():
    t = "1 2 3 4 5 6\nB C A D A B\n7 8 9\nC C A"
    r, _, _ = parse_answers(t, "columns")
    assert r.answers["6"] == "B" and r.answers["9"] == "A" and len(r.answers) == 9


def test_two_column_style_directions_and_tight_numbers():
    t = ("Directions (2-3): Study the chart.\nNote - values in thousands\n"
         "1. Q one?\n(a) 1\n(b) 2\n(c) 3\n(d) 4\n"
         "2.Chart question A?\n(a) 1\n(b) 2\n(c) 3\n(d) 4\n"
         "3.Chart question B?\n(a) 1\n(b) 2\n(c) 3\n(d) 4\n"
         "4. Plain?\n(a) 1\n(b) 2\n(c) 3\n(d) 4\n49.210102 odd?\n")
    q, name = qs(t)
    assert [x.number for x in q][:4] == [1, 2, 3, 4]
    assert q[0].passage == "" and "Study the chart" in q[1].passage and "Study the chart" in q[2].passage and q[3].passage == ""


def test_key_from_solutions_section_ignores_question_text():
    t = "1. The ratio is 1: 2 and 5: 3\n(a) 1 (b) 2 (c) 3 (d) 4\nSolutions\n1. (b): x = 3\n2. (c): y\n3. (a): z\n"
    r, name, _ = parse_answers(t, total=3)
    assert r.answers == {"1": "B", "2": "C", "3": "A"}
