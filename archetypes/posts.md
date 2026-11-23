---
title: "{{ replace .File.ContentBaseName "-" " " | title }}"
date: {{ .Date }}
draft: true
summary: ""
tags: []
---

Write the post here. Delete these lines and start with a sentence that says why
the thing was worth writing down.

## Section

Ordinary Markdown works: **bold**, _italic_, `inline code`, lists, tables,
footnotes and fenced code blocks.

```python
print("code blocks are highlighted")
```

Images go in the same folder as the post:

```markdown
![what it shows](figure.png)
```
