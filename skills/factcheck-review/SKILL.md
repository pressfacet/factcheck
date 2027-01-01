---
name: factcheck-review
description: Challenge a finished fact-check before publication, verifying every quote, number, link and conclusion. Use as the last step before a fact-check, correction or media critique is published.
---

# Review before publishing

Take the side of the outlet being criticised. Someone who did not write the check should do this. If that is not possible, start again from the sources, not from the notes, and say that the review was not independent.

## 1. Verify the quotes

Save the text of each source page and list every quotation in a JSON file:

```json
[{"id": "1", "quote": "exact words", "url": "https://…", "file": "sources/1.txt"}]
```

Then run the script in this skill's folder:

```sh
python3 scripts/check_quotes.py quotes.json
```

If you cannot run Python, search each saved page for each quotation by hand.

The script reports whether each quotation appears word for word in the saved text. A match does not show that the quotation is fair, so read the sentences around it. A page that was only read through a summarising tool cannot be saved this way. Open it directly, or mark its quotations as not verified.

## 2. Reopen every link

Check that the page still loads, says what is claimed, and has not been updated or corrected. Note the time. Keep an archived copy where that is allowed.

## 3. Attack the conclusion

1. Write the outlet's best reply. If the check does not already answer it, add the answer or weaken the conclusion.
2. Look for the sentence in the original story that you did not mention and that helps the outlet. Mention it.
3. Redo each calculation from the raw figures.
4. Test each strong word: *all, never, only, first, hid, lied, admitted*. Each needs its own evidence.
5. Use plain words. Remove any that carry anger or ridicule.
6. Hold your own headline to the standard you apply to theirs. It should name who, what and what is wrong, and claim no more than the text proves.
7. Check that uncertainty in the text also appears in the summary, pictures, translations and social posts.

## 4. Protect people

Leave out private details that the finding does not need. Treat accusations as accusations. For a serious charge against a person or organisation, recommend asking them for comment, and state whether that was done. No reply does not have to stop publication.

## 5. Decide

Return one of three results with the reasons:

- **Pass:** every claim is traced and the reply is answered.
- **Revise:** list each change needed.
- **Hold:** a central claim is unverified, or the finding depends on a reading the outlet could reasonably reject.

This review does not authorise publication. That decision belongs to the person responsible.

After publication, correct openly: keep the old wording, and state what changed, when and why.
