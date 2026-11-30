# Printing Shop Services Project Guidance

## Frontend Standard

- Read `/home/arkeoslynx/Arkeos/frontend_master_book.md` before changing UI code.
- Follow the phrase and one-to-two-sentence Title Case rule.
- Use Sentence Case for text containing three or more sentences.
- Do not rewrite user-authored text, file names, service names, identifiers, or technical values.
- Use semantic tables, quiet lists, and one clear primary action per region.
- Keep page-level horizontal overflow absent and dense tables inside named scroll wrappers.
- Use the tokens in `wwwroot/app.css`; do not add feature-local colors, radii, shadows, or control sizes.
- Verify changed screens at 390px and 1100px.

## Domain Rules

- Store money as integer cents.
- Snapshot service and price data on every order.
- Do not mutate print-job queue links from a page or component.
- Perform queue changes through `Services/QueueService.cs` and preserve transactional head, tail, active, previous, and next values.
- Reassign work only to an active printer with the same usage type.
- Preserve historical orders when deactivating catalog records.

## Verification

Run these after relevant changes:

```bash
dotnet build PrintingShopServices.sln --no-restore
dotnet test PrintingShopServices.sln --no-restore
npm run test:ui
```

Run `npm run seed:reset` then `npm run seed:info` only when deterministic demo data is needed; the reset deletes the local database and uploaded files.
