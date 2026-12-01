- **Alle paginatitels even groot:** de grote titel bovenaan elk scherm heeft nu overal dezelfde
  grootte als op de Tools-pagina. Daarvoor is er één gedeelde titel (`PageTitle` in
  `app/components/ui.tsx`); een test zorgt dat nieuwe schermen geen eigen titelgrootte meer
  kiezen. Uitzonderingen: het presenteerscherm van Lesmodus (moet achter in de klas leesbaar zijn)
  en de afdrukpagina van het dossier (titelblad van een document, geen scherm).
