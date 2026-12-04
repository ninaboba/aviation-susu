#!/usr/bin/env python3
"""
Batch Importer for all 13 ATPL CAE Oxford (2014) PDF Question Banks.
- Splits 030 Flight Performance & Planning 1 into 031 (p.1-130) & 032 (p.131-540)
- Merges 020 AGK 2 Electrics + 020 AGK 3 Powerplant into 021 AGK
- Preserves any existing explanations if re-run
- Updates data/catalog.json status='ready' & questionCount for all 13 subjects
"""

import json
import os
import sys
from typing import Any, Dict, List

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
WORKSPACE_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, '..'))
sys.path.insert(0, SCRIPT_DIR)

import extract_cae_oxford_pdf as ex  # noqa: E402


SUBJECT_SPECS: List[Dict[str, Any]] = [
    {
        'code': '010',
        'subjectKey': 'air_law',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 010 Air Law (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - Air Law (2014)',
            }
        ],
    },
    {
        'code': '021',
        'subjectKey': 'agk',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 020 Aircraft General Knowledge 2 - Electrics and Electronics (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - AGK Electrics & Electronics (2014)',
                'topicPrefix': 'EL',
                'chapterTitlePrefix': 'Electrics: ',
            },
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 020 Aircraft General Knowledge 3 - Powerplant (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - AGK Powerplant (2014)',
                'topicPrefix': 'PP',
                'chapterTitlePrefix': 'Powerplant: ',
            },
        ],
    },
    {
        'code': '022',
        'subjectKey': 'instrumentation',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 020 Aircraft General Knowledge 4 - Instrumentation (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - Instrumentation (2014)',
            }
        ],
    },
    {
        'code': '031',
        'subjectKey': 'mass_and_balance',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 030 Flight Performance & Planning 1 - Mass and Balance and Performance (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - Mass & Balance (2014)',
                'pages': '1-130',
            }
        ],
    },
    {
        'code': '032',
        'subjectKey': 'performance',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 030 Flight Performance & Planning 1 - Mass and Balance and Performance (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - Performance (2014)',
                'pages': '131-540',
            }
        ],
    },
    {
        'code': '033',
        'subjectKey': 'flight_planning',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 030 Flight Performance & Planning 2 - Flight Planning and Monitoring (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - Flight Planning & Monitoring (2014)',
            }
        ],
    },
    {
        'code': '040',
        'subjectKey': 'human_factors',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 040 Human Performance & Limitations (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - Human Performance & Limitations (2014)',
            }
        ],
    },
    {
        'code': '050',
        'subjectKey': 'meteorology',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 050 Meteorology (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - Meteorology (2014)',
            }
        ],
    },
    {
        'code': '061',
        'subjectKey': 'general_navigation',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 060 Navigation 1 - General Navigation (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - General Navigation (2014)',
            }
        ],
    },
    {
        'code': '062',
        'subjectKey': 'radio_navigation',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 060 Navigation 2 - Radio navigation.pdf',
                'book': 'CAE Oxford ATPL - Radio Navigation (2014)',
            }
        ],
    },
    {
        'code': '070',
        'subjectKey': 'operational_procedures',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 070 Operational Procedure (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - Operational Procedures (2014)',
            }
        ],
    },
    {
        'code': '081',
        'subjectKey': 'pof',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 080 Principles of Flight (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - Principles of Flight (2014)',
            }
        ],
    },
    {
        'code': '090',
        'subjectKey': 'communications',
        'sources': [
            {
                'pdf': 'pdf/CAE Oxford Aviation Academy - 090 Communications (ATPL Ground Training Series) - 2014.pdf',
                'book': 'CAE Oxford ATPL - Communications (2014)',
            }
        ],
    },
]


def load_existing_explanations(out_path: str) -> Dict[str, Dict[str, str]]:
    if not os.path.exists(out_path):
        return {}
    try:
        with open(out_path, 'r', encoding='utf-8') as f:
            existing = json.load(f)
        saved: Dict[str, Dict[str, str]] = {}
        for q in existing:
            qid = str(q.get('id', ''))
            if qid and (q.get('explanation') or q.get('explanation_quick')):
                saved[qid] = {
                    'explanation': q.get('explanation', ''),
                    'explanation_quick': q.get('explanation_quick', ''),
                }
        return saved
    except Exception:
        return {}


def main() -> int:
    out_dir = os.path.join(WORKSPACE_ROOT, 'data', 'cae_oxford')
    os.makedirs(out_dir, exist_ok=True)

    grand_total = 0
    grand_missing_ans = 0
    grand_todos = 0

    print('=== Batch Importing All 13 ATPL CAE Oxford (2014) Subjects ===\n', flush=True)

    for spec in SUBJECT_SPECS:
        code = spec['code']
        key = spec['subjectKey']
        combined_qs: List[Dict[str, Any]] = []
        combined_todos: List[Dict[str, Any]] = []

        for src in spec['sources']:
            pdf_abs = os.path.join(WORKSPACE_ROOT, src['pdf'])
            if not os.path.exists(pdf_abs):
                print(f'ERROR: Missing PDF for [{code}] {key}: {src["pdf"]}', file=sys.stderr)
                return 1

            qs, todos = ex.extract_pdf_questions(
                pdf_path=pdf_abs,
                subject_key=key,
                subject_code=code,
                book_title=src['book'],
                edition='CAE Oxford ATPL Series (2014)',
                page_range=src.get('pages'),
                extract_images=True,
                topic_prefix=src.get('topicPrefix', ''),
                chapter_title_prefix=src.get('chapterTitlePrefix', ''),
                workspace_root=WORKSPACE_ROOT,
            )
            combined_qs.extend(qs)
            combined_todos.extend(todos)

        ex.deduplicate_question_ids(combined_qs)

        out_path = os.path.join(out_dir, f'{key}.json')
        existing_exp = load_existing_explanations(out_path)
        for q in combined_qs:
            exp = existing_exp.get(str(q['id']))
            if exp:
                if exp.get('explanation'):
                    q['explanation'] = exp['explanation']
                if exp.get('explanation_quick'):
                    q['explanation_quick'] = exp['explanation_quick']

        with open(out_path, 'w', encoding='utf-8') as f:
            json.dump(combined_qs, f, ensure_ascii=False, indent=2)
            f.write('\n')

        todo_path = os.path.join(out_dir, f'{key}_figures_todo.json')
        if combined_todos:
            with open(todo_path, 'w', encoding='utf-8') as f:
                json.dump(combined_todos, f, ensure_ascii=False, indent=2)
                f.write('\n')
        elif os.path.exists(todo_path):
            os.remove(todo_path)

        ex.update_catalog_manifest(WORKSPACE_ROOT, key, len(combined_qs))

        miss_ans = sum(1 for q in combined_qs if q.get('needsAnswerReview'))
        with_imgs = sum(1 for q in combined_qs if q.get('images'))
        grand_total += len(combined_qs)
        grand_missing_ans += miss_ans
        grand_todos += len(combined_todos)

        print(
            f'  [{code}] {key:24s} -> {len(combined_qs):4d} Qs | '
            f'Imgs:{with_imgs:3d} | FigTodo:{len(combined_todos):3d} | MissAns:{miss_ans:2d}',
            flush=True,
        )

    print(
        f'\nCompleted 13 subjects: {grand_total} total questions, '
        f'{grand_todos} figure todo(s), {grand_missing_ans} needing answer review.',
        flush=True,
    )
    return 0


if __name__ == '__main__':
    sys.exit(main())
