# Chasing 5 Google Sheets integration contract

The master Google Sheet holds the authoritative bet, match group, selection and transaction records. Make corrections in that workbook. The website reads it through the Google Sheets API with read-only access. It derives its financial overview and round history from the records below.

## Exact tabs and headers

Put the headers in row 1 in the order shown. Keep every header, including headers for fields whose values may be blank. The current reader finds columns by header name and tolerates reordered headers. The order below is the workbook setup convention.

| Exact tab name | Row 1 headers in order |
| --- | --- |
| `Bets` | `Bet ID`, `Placed At`, `Stake`, `Original Odds`, `Boosted Odds`, `Potential Return`, `Status`, `Actual Return`, `Public Title`, `Legacy Key` |
| `Match Groups` | `Group ID`, `Bet ID`, `Parent Group ID`, `Public Title`, `Odds` |
| `Selections` | `Selection ID`, `Bet ID`, `Group ID`, `Public Title`, `Odds`, `Status` |
| `Transactions` | `Transaction ID`, `Recorded At`, `Type`, `Amount` |

Add all four tabs for the full tracker. Each may start with headers only. The existing legacy tabs can sync before the structured tabs are added.

### Bets

| Field | Required | Type and rules |
| --- | --- | --- |
| Bet ID | Yes | Unique, stable synthetic text ID such as `bet-001`. |
| Placed At | Yes | Timestamp for new records. A date-only value is accepted when the historical time is unknown. |
| Stake | Yes | Non-negative AUD amount. |
| Original Odds | Optional | Decimal odds of 1.00 or greater. |
| Boosted Odds | Optional | Decimal odds of 1.00 or greater. |
| Potential Return | Optional | Non-negative AUD amount quoted by the bookmaker. |
| Status | Yes | `Pending`, `Won`, `Lost`, `Void`, `Partially voided`, or `Cash-out`. |
| Actual Return | Required at settlement | Non-negative gross AUD amount actually credited. Record explicit `0.00` for a loss with no payout and the actual refund for a void. Leave blank while pending. |
| Public Title | Optional | Visitor-safe text. Defaults to `Bet` if blank. |
| Legacy Key | Optional | Exact historical tab name and Bet # joined by a colon, such as `Week 1:1`. Use only when a structured row supersedes that legacy row. |

### Match Groups

| Field | Required | Type and rules |
| --- | --- | --- |
| Group ID | Yes | Unique, stable synthetic text ID such as `group-001`. |
| Bet ID | Yes | Text ID of the parent bet. |
| Parent Group ID | Optional | Text ID of a parent group on the same bet. Blank attaches the group directly to the bet. |
| Public Title | Yes | Visitor-safe match or group label. |
| Odds | Optional | Bookmaker's decimal group odds, 1.00 or greater. |

The optional `Event At` column goes in F1 after `Odds`. Its values use the same timestamp rules as `Placed At`. Valid event dates and times are shown in the expanded group. The column can be omitted and its cells can be blank. Invalid values are flagged for spreadsheet review.

### Selections

| Field | Required | Type and rules |
| --- | --- | --- |
| Selection ID | Yes | Unique, stable synthetic text ID such as `sel-001`. |
| Bet ID | Yes | Text ID of the parent bet. |
| Group ID | Optional | Text ID of a group on the same bet. Blank attaches the selection directly to the bet. |
| Public Title | Yes | Visitor-safe selection label. |
| Odds | Optional | Bookmaker's decimal selection odds, 1.00 or greater. Leave genuinely blank when the bookmaker supplied none. |
| Status | Optional | Same permitted values as Bets. Blank means the selection result is unrecorded. |

### Transactions

| Field | Required | Type and rules |
| --- | --- | --- |
| Transaction ID | Yes | Unique, stable synthetic text ID such as `txn-001`. |
| Recorded At | Yes | Timestamp of the ledger entry. A date-only value is accepted for historical entries. |
| Type | Yes | `Deposit`, `Withdrawal`, or `Adjustment`. |
| Amount | Yes | AUD numeric amount. Enter deposits and withdrawals as positive amounts. Use a signed amount for adjustments. |

The website displays withdrawals as outflows and sums their face values in the withdrawal total. Keep any reconciliation reason or private reference in an extra, unmapped column. Preserve posted entries and add a separate adjustment row for a correction.

## IDs, relationships and legacy migration

- Format IDs and references as plain text. IDs are case-sensitive and the reader trims surrounding whitespace. Use one ID per entity, unique within its tab, and keep it stable after creation. Use synthetic IDs that contain no bookmaker references or account identifiers. The public API uses derived record keys and exposes the allowlisted record fields. Keep private details out of public titles and the legacy `Sport/Event` field.
- A group or selection must resolve to an existing bet. A parent group and its child must belong to the same bet. Group hierarchies must be acyclic. A selection with a Group ID must reference a valid group on the same bet.
- The reader keeps the first accepted row for a duplicate ID. It flags invalid required data and broken relationships for review. A settled bet with missing or invalid Actual Return remains visible but is excluded from settlement calculations and rounds. A populated recognized tab without its required headers can prevent a fresh sync.
- Preserve `Week 1` and any other existing `Week N` tabs. Their recognized headers are `Bet #`, `Date`, `Sport/Event`, `Stake`, `Odds`, `Potential Return`, `Result`, and `Actual Return`. Keep existing extra columns, formulas and header locations. The reader finds those eight headers in the existing layout. Unused placeholders are skipped. The legacy `Odds` field maps to Original Odds.
- To enrich a historical bet, create one complete structured Bets row with a fresh synthetic Bet ID and its exact Legacy Key. Copy the original financial values and status, and link new group and selection rows to the synthetic Bet ID. The website uses the structured row for that legacy key. Keep the original week row intact and use each Legacy Key only once. A structured row with missing settlement data can supersede the original, so verify the copied values before setting the key.
- Preserve the existing `Setup`, `Dashboard`, and `Copy of Week Template` tabs. The integration reads structured tabs and numbered week tabs. `Dashboard` and `Rounds` are derived website views and require no input tabs or column headers.

## Dates, currency and formulas

- Use ISO 8601 timestamps with an explicit offset for new records. Enter them as plain text, for example `2026-12-08T21:30:00+11:00` or an equivalent timestamp ending in `Z`. Native Google Sheets date-times and offset-free timestamps use the workbook time zone. The master workbook was configured for `America/Los_Angeles` when inspected. Keep its current zone to preserve the interpretation of historical native timestamps. The website displays times in `Australia/Sydney`, including daylight saving.
- For date-only source values use `YYYY-MM-DD`. Existing `DD.MM.YYYY` dates are also accepted. The website preserves the calendar day. It does not fabricate a placement time for date-only records.
- Enter money as numbers in AUD major units, such as `50.00` and `282.50`. Apply the Australian dollar display format with two decimal places. Enter odds as numbers such as `5.65`. The reader consumes unformatted, evaluated values and converts money to integer cents before totalling.
- No formulas are required. Keep historical workbook formulas for preservation. The website ignores existing dashboard totals and derives its reporting once on the server. Enter gross settlement credits from the source records. Avoid formulas that substitute a quoted return, multiply stake by odds to infer an actual return, or turn a missing settlement into zero.

## Financial and round reporting

1. An eligible settlement has a recognized non-pending status, valid stake and recorded gross Actual Return. The server sums `Actual Return - Stake` across eligible settlements for realised profit/loss. Settled stakes and actual returns sum the same eligible records. Pending stakes, quoted potential returns, deposits, withdrawals and adjustments appear separately. Each void, partial void and cash-out uses its recorded gross credit.
2. Rounds process recorded pending bets and eligible settlements in ascending placement order, using stable input order for ties. Structured rows enter before legacy rows for ties. Date-only records sort at Sydney midnight for their stated date, and eligible legacy records with missing dates sort after dated records. The first recorded pending bet or eligible settlement opens a round.
3. Only `Won` increments the win count. `Lost` ends the round. Five wins complete it. Pending bets are assigned to the round and counted separately. Incomplete settlements are excluded. `Void`, `Partially voided` and `Cash-out` belong to the current round and affect its financial result while leaving the win count and round status unchanged. The next pending bet or eligible settlement after a round closes opens the next numbered round.
4. Round start and end use the first and closing bets' placement dates. An open round has no end date. Round profit/loss uses the same settlement calculation as the financial overview. Correct historical rows in the workbook and allow the website to recalculate the report.

## Server environment

| Variable | Required | Value |
| --- | --- | --- |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Yes | Full Google service account JSON as a server-side secret. The loader reads `client_email` and `private_key`. |
| `GOOGLE_SHEETS_ID` | Optional | Bare spreadsheet ID. Omit it to use the configured master `1iNVGRE1auCaQwJCVVd3RK_7CgqEYBR35FXntJXeg11Y`. |
| `PORT` | Optional | Production HTTP port. Defaults to `3000`. |

## Configure the Google service account

1. Open Google Cloud Console and select or create the project for Chasing 5. Under **APIs & Services → Library**, enable **Google Sheets API**. [Google Workspace API enablement](https://developers.google.com/workspace/guides/enable-apis)
2. Under **IAM & Admin → Service Accounts**, create a dedicated account such as `chasing5-sheets-reader`. Copy its service account email. Workbook access is granted through sharing in Sheets. [Create Google Workspace credentials](https://developers.google.com/workspace/guides/create-credentials)
3. Open the master spreadsheet's **Share** dialog. Add that service account email as **Viewer** and retain restricted general access. The server requests the `https://www.googleapis.com/auth/spreadsheets.readonly` scope.
4. In the service account's **Keys** tab, select **Add key → Create new key → JSON**. If organization policy blocks key creation, have the project administrator arrange a permitted credential setup before deployment. The current loader expects a service account JSON key. [Google Cloud service account key instructions](https://docs.cloud.google.com/iam/docs/keys-create-delete)
5. Store the downloaded JSON as `GOOGLE_SERVICE_ACCOUNT_JSON` in the Node host's secret settings. Preserve the JSON escaping in `private_key`. For local development use a quoted, single-line JSON value in `.env.local`. Keep the key out of Git, browser environment variables, spreadsheet cells and chat.
6. Run `npm run build` and `npm start`, then request `/api/tracker`. Confirm a successful response, correct historical totals and a current `syncedAt`. The server revalidates after 60 seconds when requested and the browser refreshes every 60 seconds. Once any previous consumers of the old published CSV are migrated, check that publication in the workbook and stop it if still enabled.
