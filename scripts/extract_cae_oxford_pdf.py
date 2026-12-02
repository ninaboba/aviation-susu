#!/usr/bin/env python3
"""
ATPL CAE Oxford Textbook PDF -> Schema v2 Question Bank Extractor
=================================================================
Extracts end-of-chapter revision MCQs, options (a/b/c/d or A/B/C/D), answer keys,
chapter metadata, and figure-reference checklists from ATPL CAE Oxford PDF files.

Usage:
  python scripts/extract_cae_oxford_pdf.py --pdf ./pdf/CAE_Oxford_081_PoF.pdf --subject pof --code 081
  python scripts/extract_cae_oxford_pdf.py --pdf ./pdf/CAE_Oxford_050_Met.pdf --subject meteorology --code 050 --dry-run
  python scripts/extract_cae_oxford_pdf.py --pdf ./pdf/CAE_Oxford_081_PoF.pdf --subject pof --code 081 --pages 15-420 --update-catalog
"""

import argparse
import json
import os
import re
import sys
from typing import Any, Dict, List, Optional, Tuple

try:
    import pypdf
except ImportError:
    pypdf = None


FIGURE_REF_RE = re.compile(
    r'\b(?:Figure|Fig\.?|Diagram|Graph|Chart|Table|Annex|Appendix|Illustration)\s*[A-Z0-9.\-]*',
    re.IGNORECASE,
)

CHAPTER_HEADER_RE = re.compile(
    r'^\s*(?:CHAPTER|Chapter)\s+(\d+)\s*[:.\-–—]?\s*(.*)$'
)

QUESTIONS_HEADING_RE = re.compile(
    r'^\s*(?:Questions|Revision\s+Questions|Chapter\s+\d+\s+Questions|Self[\-\s]?Test\s+Questions)\s*$',
    re.IGNORECASE,
)

ANSWERS_HEADING_RE = re.compile(
    r'^\s*(?:Answers|Answer\s+Key|Chapter\s+\d+\s+Answers|Solutions)\s*$',
    re.IGNORECASE,
)


def parse_page_range(spec: Optional[str], total_pages: int) -> Tuple[int, int]:
    """Parse 1-indexed inclusive page range like '10-250' into 0-indexed (start, end_exclusive)."""
    if not spec:
        return 0, total_pages
    m = re.match(r'^\s*(\d+)\s*-\s*(\d+)\s*$', spec)
    if not m:
        raise ValueError(f'Invalid page range "{spec}". Expected format: START-END (e.g. 10-250)')
    start = max(1, int(m.group(1))) - 1
    end = min(total_pages, int(m.group(2)))
    if start >= end:
        raise ValueError(f'Empty page range "{spec}" for PDF with {total_pages} pages.')
    return start, end


def clean_whitespace(text: str) -> str:
    return ' '.join(text.replace('\u00a0', ' ').split())


def extract_answer_key_map(text: str) -> Dict[int, str]:
    """
    Parse answer key tables such as:
      1. a   2. c   3. b   4. d
      1 A    2 B    3 C
      1) b   2) d
    Returns { question_number: 'A'|'B'|'C'|'D' }
    """
    answers: Dict[int, str] = {}
    for m in re.finditer(r'(?<!\d)(\d{1,3})\s*[.):\-]?\s*\(?([A-Da-d])\)?(?![A-Za-z0-9])', text):
        qnum = int(m.group(1))
        letter = m.group(2).upper()
        answers[qnum] = letter
    return answers


def parse_questions_from_block(
    block_text: str,
    chapter_num: int,
    chapter_title: str,
    page_num: int,
    subject_code: str,
    book_title: str,
    edition: str,
    answer_map: Dict[int, str],
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Parse numbered MCQs and their A-D options from a chapter questions text block.
    Returns (questions_list, figure_todos_list).
    """
    questions: List[Dict[str, Any]] = []
    figure_todos: List[Dict[str, Any]] = []

    # Split at lines starting with question numbers: "1. " or "1) " or "Q1."
    raw_items = re.split(r'(?m)^\s*(?:Q\.?\s*)?(\d{1,3})\s*[.)]\s+', block_text)
    if len(raw_items) < 3:
        return questions, figure_todos

    topic_code = f'CH{chapter_num:02d}' if chapter_num > 0 else f'{subject_code} GEN'
    topic_name = chapter_title or (f'Chapter {chapter_num}' if chapter_num > 0 else 'General Revision')

    for i in range(1, len(raw_items) - 1, 2):
        qnum = int(raw_items[i])
        body = raw_items[i + 1].strip()
        if not body:
            continue

        # Locate options: lines/segments starting with a), b), c), d) or A., B., C., D.
        opt_matches = list(re.finditer(r'(?m)(?:^|\s)([A-Da-d])\s*[.)]\s+', body))
        if len(opt_matches) < 2:
            continue

        # Keep first clean A..D sequence
        stem = clean_whitespace(body[:opt_matches[0].start()])
        options: List[str] = []
        letters: List[str] = []

        for idx, m in enumerate(opt_matches):
            letter = m.group(1).upper()
            if letter in letters:
                break
            start = m.end()
            end = opt_matches[idx + 1].start() if idx + 1 < len(opt_matches) else len(body)
            opt_text = clean_whitespace(body[start:end])
            # Trim accidental trailing Answer line if inline
            opt_text = re.sub(r'\s*(?:Answer|Ans)\s*[:\-]\s*[A-Da-d].*$', '', opt_text, flags=re.IGNORECASE).strip()
            if opt_text:
                letters.append(letter)
                options.append(opt_text)

        if not stem or len(options) < 2:
            continue

        # Check inline answer fallback (e.g., "Answer: B")
        inline_ans = re.search(r'(?:Answer|Ans)\s*[:\-]\s*\(?([A-Da-d])\)?', body, re.IGNORECASE)
        ans_letter = inline_ans.group(1).upper() if inline_ans else answer_map.get(qnum, '')
        ans_idx = letters.index(ans_letter) if ans_letter in letters else -1

        qid = f'{subject_code}-{topic_code}-Q{qnum:02d}'

        entry: Dict[str, Any] = {
            'id': qid,
            'topic': topic_code,
            'topicName': topic_name,
            'question': stem,
            'options': options,
            'answer': ans_idx if ans_idx >= 0 else 0,
            'correct': options[ans_idx] if ans_idx >= 0 else options[0],
            'explanation': '',
            'explanation_quick': '',
            'source': {
                'book': book_title,
                'edition': edition,
                'chapter': chapter_num,
                'chapterTitle': topic_name,
                'page': page_num,
                'questionNumber': f'{chapter_num}.{qnum}' if chapter_num > 0 else str(qnum),
            },
        }

        if ans_idx < 0:
            entry['needsAnswerReview'] = True

        # Detect figure/diagram/table mentions so author gets an export checklist
        fig_refs = sorted(set(m.group(0).strip() for m in FIGURE_REF_RE.finditer(stem + ' ' + ' '.join(options))))
        if fig_refs:
            entry['tags'] = ['diagram']
            figure_todos.append({
                'id': qid,
                'chapter': chapter_num,
                'page': page_num,
                'references': fig_refs,
                'questionSnippet': stem[:140],
                'suggestedAssetPath': f'./data/cae_oxford/assets/{qid.lower()}.png',
            })

        questions.append(entry)

    return questions, figure_todos


def extract_from_text_pages(
    pages: List[Tuple[int, str]],
    subject_code: str,
    book_title: str,
    edition: str,
    forced_chapter: Optional[int] = None,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Walk (page_number, text) tuples, tracking chapter headings, Questions sections,
    and Answers sections to extract Schema v2 questions and figure todos.
    """
    current_chapter = forced_chapter if forced_chapter is not None else 0
    current_title = ''
    in_questions = False
    in_answers = False

    chapter_q_blocks: Dict[int, Tuple[str, int, List[str]]] = {}
    chapter_ans_blocks: Dict[int, List[str]] = {}

    for page_num, text in pages:
        lines = text.splitlines()
        for line in lines:
            stripped = line.strip()
            if not stripped:
                continue

            ch_m = CHAPTER_HEADER_RE.match(stripped)
            if ch_m and forced_chapter is None:
                current_chapter = int(ch_m.group(1))
                title_candidate = clean_whitespace(ch_m.group(2))
                if title_candidate:
                    current_title = title_candidate
                in_questions = False
                in_answers = False
                continue

            if QUESTIONS_HEADING_RE.match(stripped):
                in_questions = True
                in_answers = False
                if current_chapter not in chapter_q_blocks:
                    chapter_q_blocks[current_chapter] = (current_title, page_num, [])
                continue

            if ANSWERS_HEADING_RE.match(stripped):
                in_answers = True
                in_questions = False
                chapter_ans_blocks.setdefault(current_chapter, [])
                continue

            if in_questions:
                if current_chapter not in chapter_q_blocks:
                    chapter_q_blocks[current_chapter] = (current_title, page_num, [])
                chapter_q_blocks[current_chapter][2].append(line)
            elif in_answers:
                chapter_ans_blocks.setdefault(current_chapter, []).append(line)

    # Fallback: if no explicit "Questions" headings were detected, treat entire text as one block
    if not chapter_q_blocks and pages:
        combined = '\n'.join(t for _, t in pages)
        chapter_q_blocks[current_chapter] = (current_title, pages[0][0], combined.splitlines())

    all_questions: List[Dict[str, Any]] = []
    all_todos: List[Dict[str, Any]] = []

    for ch_num in sorted(chapter_q_blocks.keys()):
        ch_title, first_page, q_lines = chapter_q_blocks[ch_num]
        ans_text = '\n'.join(chapter_ans_blocks.get(ch_num, []))
        ans_map = extract_answer_key_map(ans_text) if ans_text else {}
        qs, todos = parse_questions_from_block(
            '\n'.join(q_lines),
            chapter_num=ch_num,
            chapter_title=ch_title,
            page_num=first_page,
            subject_code=subject_code,
            book_title=book_title,
            edition=edition,
            answer_map=ans_map,
        )
        all_questions.extend(qs)
        all_todos.extend(todos)

    return all_questions, all_todos


def update_catalog_manifest(workspace_root: str, subject_key: str, question_count: int) -> None:
    catalog_path = os.path.join(workspace_root, 'data', 'catalog.json')
    if not os.path.exists(catalog_path):
        print(f'WARN: catalog.json not found at {catalog_path}, skipping update.')
        return

    with open(catalog_path, 'r', encoding='utf-8') as f:
        catalog = json.load(f)

    updated = False
    for section in catalog.get('sections', []):
        if section.get('id') == 'cae_oxford':
            for bank in section.get('banks', []):
                if bank.get('subjectKey') == subject_key:
                    bank['questionCount'] = question_count
                    bank['status'] = 'ready' if question_count > 0 else 'coming_soon'
                    updated = True
                    break

    if updated:
        with open(catalog_path, 'w', encoding='utf-8') as f:
            json.dump(catalog, f, ensure_ascii=False, indent=2)
            f.write('\n')
        print(f'Updated data/catalog.json -> cae_oxford/{subject_key} (status=ready, questionCount={question_count})')
    else:
        print(f'WARN: subjectKey "{subject_key}" not found under section "cae_oxford" in data/catalog.json.')


def main() -> int:
    parser = argparse.ArgumentParser(
        description='Extract ATPL CAE Oxford PDF revision MCQs into Schema v2 JSON.'
    )
    parser.add_argument('--pdf', required=True, help='Path to ATPL CAE Oxford PDF file')
    parser.add_argument('--subject', required=True, help='Subject key (e.g. pof, meteorology, air_law, human_factors, mass_and_balance)')
    parser.add_argument('--code', default='081', help='Subject EASA/CAAT code (e.g. 081, 050, 010, 040, 031)')
    parser.add_argument('--book', default='ATPL CAE Oxford', help='Textbook title for source citation')
    parser.add_argument('--edition', default='CAE Oxford ATPL Series', help='Edition label')
    parser.add_argument('--pages', default=None, help='1-indexed inclusive page range (e.g. 15-420)')
    parser.add_argument('--chapter', type=int, default=None, help='Force a single chapter number when extracting a single-chapter PDF')
    parser.add_argument('--output', default=None, help='Custom output JSON path (default: data/cae_oxford/<subject>.json)')
    parser.add_argument('--dry-run', action='store_true', help='Print extraction summary without writing files')
    parser.add_argument('--update-catalog', action='store_true', help='Update data/catalog.json questionCount & status=ready')

    args = parser.parse_args()

    if pypdf is None:
        print('ERROR: pypdf is not installed. Install with: pip install pypdf', file=sys.stderr)
        return 1

    if not os.path.exists(args.pdf):
        print(f'ERROR: PDF not found: {args.pdf}', file=sys.stderr)
        return 1

    reader = pypdf.PdfReader(args.pdf)
    total_pages = len(reader.pages)
    start_idx, end_idx = parse_page_range(args.pages, total_pages)

    print(f'Reading {args.pdf} (pages {start_idx + 1}..{end_idx} of {total_pages})...')
    pages: List[Tuple[int, str]] = []
    for idx in range(start_idx, end_idx):
        txt = reader.pages[idx].extract_text() or ''
        pages.append((idx + 1, txt))

    questions, figure_todos = extract_from_text_pages(
        pages,
        subject_code=args.code,
        book_title=args.book,
        edition=args.edition,
        forced_chapter=args.chapter,
    )

    missing_ans = sum(1 for q in questions if q.get('needsAnswerReview'))
    print(f'Extracted {len(questions)} question(s), {len(figure_todos)} figure reference(s), {missing_ans} needing answer review.')

    if args.dry_run:
        if questions:
            print('\nSample first extracted question:')
            print(json.dumps(questions[0], ensure_ascii=False, indent=2))
        return 0

    workspace_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    out_path = args.output or os.path.join(workspace_root, 'data', 'cae_oxford', f'{args.subject}.json')
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)

    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(questions, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(f'Saved question bank -> {out_path}')

    if figure_todos:
        todo_path = os.path.join(workspace_root, 'data', 'cae_oxford', f'{args.subject}_figures_todo.json')
        with open(todo_path, 'w', encoding='utf-8') as f:
            json.dump(figure_todos, f, ensure_ascii=False, indent=2)
            f.write('\n')
        print(f'Saved figure checklist -> {todo_path}')

    if args.update_catalog:
        update_catalog_manifest(workspace_root, args.subject, len(questions))

    return 0


if __name__ == '__main__':
    sys.exit(main())
