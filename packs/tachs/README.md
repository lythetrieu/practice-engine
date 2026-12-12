# TACHS pack

A practice pack for the TACHS (Test for Admission into Catholic High Schools, grade 8). Six timed sections in a fixed
order: Reading, Written Expression, Mathematics, and the three Ability subtests (Figure Matrices, Paper Folding, Figure
Classification). Ten fixed full forms, or a new mix drawn from the pack.

Every question is an original practice question. None is an official TACHS item, and the score is an estimate of the
percent right, not a percentile rank.

## Files

Written by hand: `pack.yaml`, `curriculum.yaml`, `brand/logo.svg`, this file.

Written by the converter (git-ignored here, see `.gitignore`): `questions/`, `passages/`, `figures/`, `forms.json`,
`skills.yaml`. The converter lives with the bank in the GTS repo:

```bash
python3 -I content-research/tachs-bank/to_practice_engine.py --out ~/Desktop/practice-engine/packs/tachs
```

Then:

```bash
npm run build -- --pack tachs
```

## Engine features this pack uses

- `choiceFigures` on multiple choice: the Ability items have five pictures as choices.
- `choiceLetters: [ABCDE, JKLMN]`: A–D (A–E) on odd questions, J–M (J–N) on even ones, as on the test.
- `fullTest.forms: forms.json`: the ten fixed forms; the start screen lets the student pick one.
- `<u>…</u>` in passages and `numbered: false`: Written Expression pieces number their own sentences and underline the
  parts the questions ask about.
