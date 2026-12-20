# Documentation

- [admin-portal.md](admin-portal.md): setting up and extending the admin portal
- [business/](business/): business documents. Every PDF and HTML file here is published to the admin portal's Documents list, behind login.
  - `customer-facing/`: drop-off instructions (edit the `.html`, then regenerate the PDF)
  - `marketing/`: flyers and labels
  - `operations/`: condition grading guides
  - `templates/`: repair agreement master, additional work authorization (edit the `.html`, then regenerate the fillable PDF with `npm run pdf -- <file.html>`)

The repair agreement, additional work authorization, and drop-off instructions share one look: 130px logo, the same title, business name, tagline, and contact line, purple section headings, and the pink closing band. The HTML file is the source for each; don't edit the PDFs directly.
  - `roadmap/`: automation ideas and planned features

This GitHub repository is public. Don't add completed customer agreements, customer contact details, or customer photos here.
