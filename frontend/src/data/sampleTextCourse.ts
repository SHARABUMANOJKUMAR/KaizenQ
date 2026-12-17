export const SAMPLE_TEXT_COURSE = `---
title: Python Algorithms & Flowcharts
description: Master problem solving in Python with live code examples, flowcharts, tables, and interactive IDLE practice.
level: Beginner
thumbnail: https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=900&q=80
---

# Module 1: Foundations & Control Flow

## Variables and Conditionals

Welcome to **Python Algorithms & Flowcharts**! Every program makes decisions based on data.

> [!NOTE]
> Python uses indentation (4 spaces) instead of curly braces \`{}\` to define code blocks.

\`\`\`python
def classify_score(score: int) -> str:
    if score >= 90:
        return "Grade A"
    elif score >= 75:
        return "Grade B"
    return "Keep Practicing"

print(classify_score(92))
print(classify_score(68))
\`\`\`

> [!TIP]
> Click **Try in IDLE** on any code block to test and modify it directly in the KaizenQ Practice IDE.

## Decision Flowchart

Here is how the \`classify_score\` function branches at runtime:

\`\`\`mermaid
flowchart TD
    A[Start: Receive score] --> B{score >= 90?}
    B -- Yes --> C[Return Grade A]
    B -- No --> D{score >= 75?}
    D -- Yes --> E[Return Grade B]
    D -- No --> F[Return Keep Practicing]
\`\`\`

| Score Range | Output | Meaning |
| --- | --- | --- |
| 90 - 100 | Grade A | Mastery achieved |
| 75 - 89 | Grade B | Strong progress |
| Below 75 | Keep Practicing | Review fundamentals |

# Module 2: Loops & Complexity

## Iterating Efficiently

Use \`for\` loops with \`enumerate()\` when you need both the index and value:

\`\`\`python
nums = [2, 7, 11, 15]
target = 9

seen = {}
for idx, val in enumerate(nums):
    diff = target - val
    if diff in seen:
        print(f"Pair indices: {[seen[diff], idx]}")
        break
    seen[val] = idx
\`\`\`

> [!WARNING]
> Avoid nested \`O(n^2)\` loops when a hash map (\`dict\`) can solve the lookup in \`O(n)\` time!

## Visual Reference

![Code visualization](https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=80)

Explore official documentation at [Python Docs](https://docs.python.org/3/).
`;
