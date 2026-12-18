# Dogeared automation ideas

Working notes from recent Dogeared conversations about customer intake, repair agreements, drop-off instructions, condition grading, marketing materials, and the website. These are ideas to prioritize; none of the workflows below is currently automated end to end.

## Best first projects

### 1. Customer inquiry follow-up assistant

- Find new messages that look like repair inquiries and flag threads that appear to need a reply.
- Produce a daily review list and draft replies using the current tone, repair process, and contact details.
- Treat “unanswered” as a best-effort signal: Gmail search alone can miss replies or include messages handled elsewhere.
- Avoid excluding all work-address senders. A customer may write from a company account. Keep spam handling conservative so real inquiries stay visible.
- Leave sending and customer-specific promises for owner review.

### 2. Intake-to-quote package

- Collect the customer’s contact details, toy description, repair request, condition notes, and photos in one intake record.
- Assign a quote number and populate the repair agreement from the approved master template.
- Produce a fillable PDF and check that required fields, placeholders, page count, and printed layout are correct.
- Prepare a draft message and drop-off instructions that include the quote number.
- Require owner review of scope, price, turnaround, and any additional-work limit before the quote is sent.

### 3. Repair queue and status tracker

- Track each repair from inquiry and quote through approval, drop-off, work, customer update, pickup, and payment.
- Keep the queue order and quote-expiration rules visible; record turnaround from the start of work.
- Prompt for a customer update when a repair changes status or needs approval.
- Record only work the customer authorized and completed work for billing. An additional-work limit is not itself a charge.

## Helpful follow-on projects

### Condition grading and repair notes

- Use the condition guide and risk reference as the source for consistent grade descriptions and customer-facing explanations.
- Generate a draft assessment from intake notes and photos, with links back to the evidence and guide section used.
- Keep the grade, risk judgment, and final price under owner review.

### Consistent customer documents

- Maintain one approved source for the repair agreement and drop-off instructions, then generate print-ready PDFs from it.
- Keep the company name, logo, and tagline consistent across the HTML, fillable PDFs, and web pages. The current tagline is “Love and care are the antidote.”
- Check links, required fields, page breaks, and rendered pages whenever a template changes.

### Reusable marketing output

- Generate common print layouts from approved source artwork: two flyers on a letter-size landscape page, 2-inch round labels, and QR code assets.
- Save the print size, orientation, and scaling instructions alongside each export so repeat runs are predictable.

### Website and deployment checks

- After a change is pushed to `main`, check the Cloudflare Workers Build result and the live homepage and contact form.
- Keep the contact recipient fixed at `contact@dogearedplush.com` and use the visitor’s email only as reply-to.
- Monitor the public favicon and basic search visibility, then prepare Search Console follow-up steps for owner review when needed.

## Data and review boundaries

- Keep completed customer agreements, contact details, and repair photos out of this public GitHub repository. Store those in an access-controlled customer system.
- Draft and organize customer communication automatically, but get owner review before sending quotes, changing scope, promising dates, or requesting payment.
- Treat the master agreement and pricing or risk guidance as controlled source material; generated customer copies should not overwrite the templates.
