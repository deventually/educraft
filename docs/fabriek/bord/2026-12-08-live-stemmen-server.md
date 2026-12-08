- **Live stemmen, deel 1: de stempagina voor studenten:** studenten kunnen zonder account stemmen op
  een stelling. Ze gaan naar `/vote`, typen de code van het scherm (of scannen later de QR) en
  kiezen *Eens*, *Twijfel* of *Oneens*. Van mening veranderen mag tot de volgende stelling. De
  uitslag zien ze pas als de docent hem laat zien. LimeOnIt bewaart niet wie wat stemt: geen
  account, geen cookie, geen naam, en de stemmen staan alleen in het geheugen zolang de les loopt.
  De knoppen voor de docent in de lesmodus (code, QR, live uitslag) komen in deel 2; dit deel
  verandert nog niets aan wat een docent ziet.

Bijvangst: `npm audit` sloeg op 8 december aan op een nieuw lek in `unzipper` (Zip Slip,
GHSA-2756-j7rr-9464), dat via `exceljs` binnenkomt. Een override zet `unzipper` op 0.12.5; Excel
lezen en schrijven werkt nog (exporttests en een heen-en-terugtest).
