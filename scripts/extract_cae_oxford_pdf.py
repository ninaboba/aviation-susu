#!/usr/bin/env python3
"""
ATPL CAE Oxford Textbook PDF -> Schema v2 Question Bank Extractor
=================================================================
Supports both 2014 CAE Oxford ATPL Ground Training Series PDFs (with
chapter-end Questions & horizontal Answers tables + embedded figures)
and standard chapter/question layouts.

Usage:
  python scripts/extract_cae_oxford_pdf.py --pdf "pdf/CAE Oxford Aviation Academy - 050 Meteorology (ATPL Ground Training Series) - 2014.pdf" --subject meteorology --code 050 --book "CAE Oxford ATPL - Meteorology (2014)" --extract-images --update-catalog
"""

import argparse
import json
import logging
import os
import re
import sys
from typing import Any, Dict, List, Optional, Tuple

try:
    import pypdf
    logging.getLogger('pypdf').setLevel(logging.ERROR)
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
    r'^\s*(?:Questions|Revision\s+Questions|Chapter\s+\d+\s+Questions|Self[\-\s]?Test\s+Questions|Specimen\s+Questions(?:\s*[-–]\s*\w+)?)\s*$',
    re.IGNORECASE,
)

ANSWERS_HEADING_RE = re.compile(
    r'^\s*(?:Answers|Answer\s+Key|Chapter\s+\d+\s+Answers|Solutions|Answers\s*[-–]\s*\w+)\s*$',
    re.IGNORECASE,
)


def parse_page_range(spec: Optional[str], total_pages: int) -> Tuple[int, int]:
    if not spec:
        return 0, total_pages
    m = re.match(r'^\s*(\d+)\s*-\s*(\d+)\s*$', spec)
    if not m:
        raise ValueError(f'Invalid page range "{spec}". Expected START-END (e.g. 10-250)')
    start = max(1, int(m.group(1))) - 1
    end = min(total_pages, int(m.group(2)))
    if start >= end:
        raise ValueError(f'Empty page range "{spec}" for PDF with {total_pages} pages.')
    return start, end


def clean_whitespace(text: str) -> str:
    return ' '.join(text.replace('\u00a0', ' ').split())


def strip_running_noise(text: str) -> str:
    """Remove 2014 CAE Oxford running page headers/footers inside Questions/Answers."""
    lines = text.splitlines()
    cleaned: List[str] = []
    for line in lines:
        s = line.strip()
        if re.match(r'^(?:\d+\s+)?(?:Questions|Answers)\d*$', s, re.IGNORECASE):
            continue
        if re.match(r'^\d{1,3}$', s):
            continue
        cleaned.append(line)
    return '\n'.join(cleaned)


def extract_answer_key_map(text: str) -> Dict[int, str]:
    """
    Parse both:
      1) Horizontal table rows (2014 CAE Oxford):
           1 2 3 4 5 6 7 8 9 10 11 12
           a b c a b b d c a b d a
      2) Inline / column pairs:
           1. a  2. c  3. b  or  1 a  2 b
    """
    answers: Dict[int, str] = {}
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]

    # Pass 1: Horizontal paired rows (spaces or tabs)
    i = 0
    while i < len(lines) - 1:
        nums = re.findall(r'^\d+(?:[\s\t]+\d+)*$', lines[i])
        lets = re.findall(r'^[a-dA-D](?:[\s\t]+[a-dA-D])*$', lines[i + 1])
        if nums and lets:
            n_list = [int(x) for x in lines[i].split()]
            l_list = [x.upper() for x in lines[i + 1].split()]
            if len(n_list) == len(l_list):
                for qn, lt in zip(n_list, l_list):
                    answers[qn] = lt
                i += 2
                continue
        i += 1

    # Pass 2: Inline/column pairs fallback (supplement any missing keys)
    for m in re.finditer(r'(?<!\d)(\d{1,3})\s*[.):\-]?\s*\(?([A-Da-d])\)?(?![A-Za-z0-9])', text):
        qn = int(m.group(1))
        if qn not in answers:
            answers[qn] = m.group(2).upper()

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
    page_images: Dict[int, List[str]],
    topic_prefix: str = '',
    chapter_title_prefix: str = '',
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    questions: List[Dict[str, Any]] = []
    figure_todos: List[Dict[str, Any]] = []

    cleaned_block = strip_running_noise(block_text)
    raw_items = re.split(r'(?m)^\s*(?:Q\.?\s*)?(\d{1,3})\s*[.)]\s+', cleaned_block)
    if len(raw_items) < 3:
        return questions, figure_todos

    base_topic = f'CH{chapter_num:02d}' if chapter_num > 0 else f'{subject_code} GEN'
    topic_code = f'{topic_prefix}-{base_topic}' if topic_prefix else base_topic
    raw_topic_name = chapter_title or (f'Chapter {chapter_num}' if chapter_num > 0 else 'General Revision')
    topic_name = f'{chapter_title_prefix}{raw_topic_name}' if chapter_title_prefix else raw_topic_name

    for i in range(1, len(raw_items) - 1, 2):
        qnum = int(raw_items[i])
        body = raw_items[i + 1].strip()
        if not body:
            continue

        # Support "a. Option" / "a) Option" / "A. Option", then inline, then rare period-less "a Option"
        opt_matches = list(re.finditer(r'(?m)^\s*([A-Da-d])\s*[.)]\s+', body))
        if len(opt_matches) < 2:
            opt_matches = list(re.finditer(r'(?:^|\s)([A-Da-d])\s*[.)]\s+', body))
        if len(opt_matches) < 2:
            opt_matches = list(re.finditer(r'(?m)^\s*([a-d])\s+(?=[A-Z0-9\-\+])', body))
        if len(opt_matches) < 2:
            opt_matches = list(re.finditer(r'(?:^|\s)([a-d])\s+(?=[A-Z0-9\-\+])', body))
        if len(opt_matches) < 2:
            continue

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
            opt_text = re.sub(r'\s*(?:Answer|Ans)\s*[:\-]\s*[A-Da-d].*$', '', opt_text, flags=re.IGNORECASE).strip()
            if opt_text:
                letters.append(letter)
                options.append(opt_text)

        if not stem or len(options) < 2:
            continue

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

        fig_refs = sorted(set(m.group(0).strip() for m in FIGURE_REF_RE.finditer(stem + ' ' + ' '.join(options))))
        if fig_refs:
            entry['tags'] = ['diagram']
            matched_imgs = page_images.get(page_num, [])
            if matched_imgs:
                entry['images'] = [
                    {
                        'src': img_rel,
                        'caption': f'{fig_refs[0]} (p.{page_num})',
                        'alt': f'{fig_refs[0]} for {qid}',
                    }
                    for img_rel in matched_imgs[:2]
                ]
            else:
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


def deduplicate_question_ids(questions: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    seen: Dict[str, int] = {}
    for q in questions:
        base = q['id']
        if base in seen:
            seen[base] += 1
            q['id'] = f'{base}-{seen[base]}'
        else:
            seen[base] = 1
    return questions


def extract_from_text_pages(
    pages: List[Tuple[int, str]],
    subject_code: str,
    book_title: str,
    edition: str,
    forced_chapter: Optional[int] = None,
    page_images: Optional[Dict[int, List[str]]] = None,
    topic_prefix: str = '',
    chapter_title_prefix: str = '',
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    current_chapter = forced_chapter if forced_chapter is not None else 0
    current_title = ''
    in_questions = False
    in_answers = False

    chapter_q_blocks: Dict[int, Tuple[str, int, List[str]]] = {}
    chapter_ans_blocks: Dict[int, List[str]] = {}

    for page_num, text in pages:
        lines = text.splitlines()
        idx = 0
        while idx < len(lines):
            stripped = lines[idx].strip()
            if not stripped:
                idx += 1
                continue

            # 2014 CAE Oxford chapter header: "<num>\nChapter\n<Title>"
            if (
                forced_chapter is None
                and stripped.lower() == 'chapter'
                and idx > 0
                and re.match(r'^\d{1,2}$', lines[idx - 1].strip())
            ):
                current_chapter = int(lines[idx - 1].strip())
                title_candidate = clean_whitespace(lines[idx + 1]) if idx + 1 < len(lines) else ''
                if title_candidate and not re.match(r'^(?:Introduction|Questions|Answers)', title_candidate, re.I):
                    current_title = title_candidate
                in_questions = False
                in_answers = False
                idx += 1
                continue

            ch_m = CHAPTER_HEADER_RE.match(stripped)
            if ch_m and forced_chapter is None:
                current_chapter = int(ch_m.group(1))
                title_candidate = clean_whitespace(ch_m.group(2))
                if title_candidate:
                    current_title = title_candidate
                in_questions = False
                in_answers = False
                idx += 1
                continue

            if QUESTIONS_HEADING_RE.match(stripped):
                if idx + 1 < len(lines) and '....' in lines[idx + 1]:
                    idx += 1
                    continue
                in_questions = True
                in_answers = False
                if current_chapter not in chapter_q_blocks:
                    chapter_q_blocks[current_chapter] = (current_title, page_num, [])
                idx += 1
                continue

            if ANSWERS_HEADING_RE.match(stripped):
                if idx + 1 < len(lines) and '....' in lines[idx + 1]:
                    idx += 1
                    continue
                in_answers = True
                in_questions = False
                chapter_ans_blocks.setdefault(current_chapter, [])
                idx += 1
                continue

            if in_questions:
                if current_chapter not in chapter_q_blocks:
                    chapter_q_blocks[current_chapter] = (current_title, page_num, [])
                chapter_q_blocks[current_chapter][2].append(lines[idx])
            elif in_answers:
                chapter_ans_blocks.setdefault(current_chapter, []).append(lines[idx])

            idx += 1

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
            page_images=page_images or {},
            topic_prefix=topic_prefix,
            chapter_title_prefix=chapter_title_prefix,
        )
        all_questions.extend(qs)
        all_todos.extend(todos)

    deduplicate_question_ids(all_questions)
    return all_questions, all_todos


def extract_pdf_questions(
    pdf_path: str,
    subject_key: str,
    subject_code: str,
    book_title: str,
    edition: str = 'CAE Oxford ATPL Series (2014)',
    page_range: Optional[str] = None,
    forced_chapter: Optional[int] = None,
    extract_images: bool = False,
    topic_prefix: str = '',
    chapter_title_prefix: str = '',
    workspace_root: Optional[str] = None,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    if pypdf is None:
        raise RuntimeError('pypdf is not installed. Install with: pip install pypdf')

    if workspace_root is None:
        workspace_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))

    reader = pypdf.PdfReader(pdf_path)
    total_pages = len(reader.pages)
    start_idx, end_idx = parse_page_range(page_range, total_pages)

    pages: List[Tuple[int, str]] = []
    page_images: Dict[int, List[str]] = {}
    assets_dir = os.path.join(workspace_root, 'data', 'cae_oxford', 'assets', subject_key)

    in_q_section = False
    for idx in range(start_idx, end_idx):
        page_num = idx + 1
        txt = reader.pages[idx].extract_text() or ''
        pages.append((page_num, txt))

        # Only inspect images on actual Questions pages (fast & skips theory diagrams)
        if re.search(r'(?im)^\s*(?:Questions|Specimen\s+Questions)', txt):
            in_q_section = True
        elif re.search(r'(?im)^\s*(?:Answers|Chapter)\b', txt):
            in_q_section = False

        if extract_images and in_q_section and FIGURE_REF_RE.search(txt):
            try:
                imgs = reader.pages[idx].images
                if imgs:
                    os.makedirs(assets_dir, exist_ok=True)
                    saved_paths = []
                    for img_i, img_obj in enumerate(imgs):
                        ext = os.path.splitext(img_obj.name)[1] or '.png'
                        prefix_tag = f'{topic_prefix.lower()}_' if topic_prefix else ''
                        fname = f'{prefix_tag}p{page_num:03d}_fig{img_i + 1}{ext}'
                        fpath = os.path.join(assets_dir, fname)
                        with open(fpath, 'wb') as f_img:
                            f_img.write(img_obj.data)
                        saved_paths.append(f'./data/cae_oxford/assets/{subject_key}/{fname}')
                    if saved_paths:
                        page_images[page_num] = saved_paths
            except Exception:
                pass

    return extract_from_text_pages(
        pages,
        subject_code=subject_code,
        book_title=book_title,
        edition=edition,
        forced_chapter=forced_chapter,
        page_images=page_images,
        topic_prefix=topic_prefix,
        chapter_title_prefix=chapter_title_prefix,
    )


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
    parser.add_argument('--subject', required=True, help='Subject key (e.g. pof, meteorology, air_law, agk)')
    parser.add_argument('--code', default='081', help='Subject EASA/CAAT code (e.g. 081, 050, 010)')
    parser.add_argument('--book', default='ATPL CAE Oxford', help='Textbook title for source citation')
    parser.add_argument('--edition', default='CAE Oxford ATPL Series (2014)', help='Edition label')
    parser.add_argument('--pages', default=None, help='1-indexed inclusive page range (e.g. 15-420)')
    parser.add_argument('--chapter', type=int, default=None, help='Force a single chapter number')
    parser.add_argument('--topic-prefix', default='', help='Optional topic code prefix (e.g. EL, PP)')
    parser.add_argument('--chapter-title-prefix', default='', help='Optional chapter title prefix')
    parser.add_argument('--output', default=None, help='Custom output JSON path')
    parser.add_argument('--extract-images', action='store_true', help='Extract embedded images from question pages')
    parser.add_argument('--dry-run', action='store_true', help='Print extraction summary without writing files')
    parser.add_argument('--update-catalog', action='store_true', help='Update data/catalog.json questionCount & status=ready')

    args = parser.parse_args()

    if pypdf is None:
        print('ERROR: pypdf is not installed. Install with: pip install pypdf', file=sys.stderr)
        return 1

    if not os.path.exists(args.pdf):
        print(f'ERROR: PDF not found: {args.pdf}', file=sys.stderr)
        return 1

    workspace_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    print(f'Reading {args.pdf}...')

    questions, figure_todos = extract_pdf_questions(
        pdf_path=args.pdf,
        subject_key=args.subject,
        subject_code=args.code,
        book_title=args.book,
        edition=args.edition,
        page_range=args.pages,
        forced_chapter=args.chapter,
        extract_images=args.extract_images and not args.dry_run,
        topic_prefix=args.topic_prefix,
        chapter_title_prefix=args.chapter_title_prefix,
        workspace_root=workspace_root,
    )

    missing_ans = sum(1 for q in questions if q.get('needsAnswerReview'))
    with_imgs = sum(1 for q in questions if q.get('images'))
    print(
        f'Extracted {len(questions)} question(s), {with_imgs} with attached figure(s), '
        f'{len(figure_todos)} figure todo(s), {missing_ans} needing answer review.'
    )

    if args.dry_run:
        if questions:
            print('\nSample first extracted question:')
            print(json.dumps(questions[0], ensure_ascii=False, indent=2))
        return 0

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
