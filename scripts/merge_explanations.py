#!/usr/bin/env python3
"""
scripts/merge_explanations.py
Safe chunk splitter, idempotent explanation merger, and 100% coverage/KaTeX checker
for ATPL CAE Oxford question banks.

Modes:
  --split <bank.json> --chunk-size 45 --out-dir <dir>
  --merge <bank.json> --chunks-dir <dir>
  --check <bank1.json> [<bank2.json> ...]
"""

import argparse
import glob
import json
import os
import sys
from typing import Any, Dict, List


def count_unescaped_dollars(text: str) -> int:
    # Count single/double $ delimiters roughly to catch stray unclosed $ math
    cleaned = text.replace(r'\$', '').replace('$$', '')
    return cleaned.count('$')


def check_balanced_math(text: str) -> bool:
    if not text:
        return True
    if text.count('$$') % 2 != 0:
        return False
    if count_unescaped_dollars(text) % 2 != 0:
        return False
    return True


def cmd_split(bank_path: str, chunk_size: int, out_dir: str) -> int:
    with open(bank_path, 'r', encoding='utf-8') as f:
        questions = json.load(f)

    missing = [
        {
            'id': q['id'],
            'topic': q.get('topic', ''),
            'topicName': q.get('topicName', ''),
            'question': q.get('question', ''),
            'options': q.get('options', []),
            'correct': q.get('correct', ''),
        }
        for q in questions
        if not (q.get('explanation_quick') or '').strip()
        or not (q.get('explanation') or '').strip()
    ]

    os.makedirs(out_dir, exist_ok=True)
    # Clean old input chunks so stale chunks don't linger
    for old_f in glob.glob(os.path.join(out_dir, 'chunk_*.json')):
        os.remove(old_f)

    if not missing:
        print(f'[SPLIT] {os.path.basename(bank_path)}: 0 questions missing explanations.')
        return 0

    total_chunks = (len(missing) + chunk_size - 1) // chunk_size
    for idx in range(total_chunks):
        part = missing[idx * chunk_size : (idx + 1) * chunk_size]
        chunk_file = os.path.join(out_dir, f'chunk_{idx + 1:03d}.json')
        with open(chunk_file, 'w', encoding='utf-8') as cf:
            json.dump(part, cf, ensure_ascii=False, indent=2)
            cf.write('\n')

    print(
        f'[SPLIT] {os.path.basename(bank_path)}: {len(missing)}/{len(questions)} missing -> '
        f'{total_chunks} chunk(s) in {out_dir}'
    )
    return 0


def parse_chunk_payload(data: Any) -> Dict[str, Dict[str, str]]:
    out: Dict[str, Dict[str, str]] = {}
    if isinstance(data, dict):
        for qid, val in data.items():
            if isinstance(val, dict):
                out[str(qid)] = {
                    'explanation_quick': str(val.get('explanation_quick', '')).strip(),
                    'explanation': str(val.get('explanation', '')).strip(),
                }
    elif isinstance(data, list):
        for item in data:
            if isinstance(item, dict) and 'id' in item:
                out[str(item['id'])] = {
                    'explanation_quick': str(item.get('explanation_quick', '')).strip(),
                    'explanation': str(item.get('explanation', '')).strip(),
                }
    return out


def cmd_merge(bank_path: str, chunks_dir: str) -> int:
    with open(bank_path, 'r', encoding='utf-8') as f:
        questions = json.load(f)

    # Snapshot immutable fields to assert zero tampering
    snapshot = [
        (q.get('id'), q.get('question'), q.get('options'), q.get('answer'), q.get('correct'))
        for q in questions
    ]

    merged_map: Dict[str, Dict[str, str]] = {}
    chunk_files = sorted(glob.glob(os.path.join(chunks_dir, '*.json')))
    parse_errors = 0

    for cf in chunk_files:
        try:
            with open(cf, 'r', encoding='utf-8') as fh:
                payload = json.load(fh)
            merged_map.update(parse_chunk_payload(payload))
        except Exception as err:
            parse_errors += 1
            print(f'  WARN: Failed to parse {os.path.basename(cf)}: {err}', file=sys.stderr)

    updated = 0
    for q in questions:
        qid = str(q.get('id', ''))
        if qid in merged_map:
            item = merged_map[qid]
            if item.get('explanation_quick'):
                q['explanation_quick'] = item['explanation_quick']
            if item.get('explanation'):
                q['explanation'] = item['explanation']
            updated += 1

    # Verify immutability of question text, options, answer, correct
    for idx, q in enumerate(questions):
        assert (q.get('id'), q.get('question'), q.get('options'), q.get('answer'), q.get('correct')) == snapshot[idx]

    with open(bank_path, 'w', encoding='utf-8') as f:
        json.dump(questions, f, ensure_ascii=False, indent=2)
        f.write('\n')

    complete = sum(
        1
        for q in questions
        if (q.get('explanation_quick') or '').strip() and (q.get('explanation') or '').strip()
    )
    print(
        f'[MERGE] {os.path.basename(bank_path)}: applied {updated} entries from {len(chunk_files)} file(s) '
        f'(parseErrors={parse_errors}) -> coverage {complete}/{len(questions)}'
    )
    return 0


def cmd_check(bank_paths: List[str]) -> int:
    all_ok = True
    for bp in bank_paths:
        if not os.path.exists(bp):
            print(f'[CHECK] FAIL: file not found: {bp}')
            all_ok = False
            continue
        with open(bp, 'r', encoding='utf-8') as f:
            questions = json.load(f)

        missing_quick = []
        missing_exp = []
        bad_math = []

        for q in questions:
            qid = q.get('id')
            quick = (q.get('explanation_quick') or '').strip()
            exp = (q.get('explanation') or '').strip()
            if len(quick) < 8:
                missing_quick.append(qid)
            if len(exp) < 20:
                missing_exp.append(qid)
            if not check_balanced_math(quick) or not check_balanced_math(exp):
                bad_math.append(qid)

        ok = not missing_quick and not missing_exp and not bad_math
        status = 'PASS' if ok else 'FAIL'
        print(
            f'[CHECK] [{status}] {os.path.basename(bp)}: {len(questions)} Qs | '
            f'missingQuick={len(missing_quick)} | missingExp={len(missing_exp)} | unbalancedMath={len(bad_math)}'
        )
        if not ok:
            all_ok = False
            if missing_quick:
                print(f'   sample missingQuick: {missing_quick[:5]}')
            if missing_exp:
                print(f'   sample missingExp: {missing_exp[:5]}')
            if bad_math:
                print(f'   sample unbalancedMath: {bad_math[:5]}')

    return 0 if all_ok else 1


def main() -> int:
    parser = argparse.ArgumentParser(description='Split, merge, and verify CAE Oxford explanations.')
    parser.add_argument('--split', default=None, help='Path to bank JSON to split missing questions')
    parser.add_argument('--chunk-size', type=int, default=45, help='Questions per chunk (default: 45)')
    parser.add_argument('--out-dir', default=None, help='Output directory for split chunks')

    parser.add_argument('--merge', default=None, help='Path to bank JSON to merge explanation chunks into')
    parser.add_argument('--chunks-dir', default=None, help='Directory containing chunk output JSON files')

    parser.add_argument('--check', nargs='+', default=None, help='Bank JSON file(s) to verify 100%% explanation coverage')

    args = parser.parse_args()

    if args.split:
        if not args.out_dir:
            print('ERROR: --out-dir is required with --split', file=sys.stderr)
            return 1
        return cmd_split(args.split, args.chunk_size, args.out_dir)

    if args.merge:
        if not args.chunks_dir:
            print('ERROR: --chunks-dir is required with --merge', file=sys.stderr)
            return 1
        return cmd_merge(args.merge, args.chunks_dir)

    if args.check:
        return cmd_check(args.check)

    parser.print_help()
    return 1


if __name__ == '__main__':
    sys.exit(main())
