# LimeOnIt installeren met Docker

Deze gids is voor wie LimeOnIt op een eigen server of laptop wil draaien, zonder de
ontwikkelomgeving. Je hebt alleen **Docker** nodig (Docker Desktop of Docker Engine met
`docker compose`). Geen Node, geen npm, geen broncode-gereedschap.

LimeOnIt draait als één container. De database is één SQLite-bestand op een volume, dus je hoeft
geen databaseserver te beheren. Het taalmodel (LLM) koppel je met een API-sleutel in `.env`.

## 1. Wat je krijgt

Je hebt drie bestanden nodig, die in de repo staan:

| Bestand | Waarvoor |
| --- | --- |
| `docker-compose.yml` | Start de app, met poort, volume en herstart. |
| `.env.example` | Voorbeeld van de instellingen. Je kopieert hem naar `.env`. |
| `Dockerfile` | Alleen nodig als je de image zelf bouwt. |

Er zijn twee manieren om aan de image te komen:

- **Zelf bouwen** in een map met de repo: `docker compose build`. Daarna heb je de broncode niet meer
  nodig.
- **Een kant-en-klare image overnemen**, zonder broncode. Op de bouwmachine:
  `docker save limeonit:latest | gzip > limeonit.tar.gz`. Op de doelmachine:
  `docker load < limeonit.tar.gz`, en daarnaast alleen `docker-compose.yml` en `.env`.
  Haal op de doelmachine de regel `build: .` uit `docker-compose.yml`.

## 2. Instellen

Kopieer het voorbeeld en vul het in:

```sh
cp .env.example .env
```

Minimaal nodig:

| Variabele | Wat erin moet |
| --- | --- |
| `SESSION_SECRET` | Een lange willekeurige tekst (32+ tekens). Maak er een met `openssl rand -base64 48`. Zonder deze start de app niet. |
| `APP_ORIGIN` | Het adres waarop docenten de app openen, bijvoorbeeld `https://limeonit.school.nl`. Komt in uitnodigingslinks. |
| `ANTHROPIC_API_KEY` | De sleutel voor Claude (console.anthropic.com). |
| `STUDENT_WORK_KEY` | Versleutelt de bewaarde studentverslagen, zodat een docent vanuit Mijn werk verder kan met het verslag erbij. Maak er een met `openssl rand -base64 32`. Zonder deze sleutel bewaart de app geen verslagen. Bewaar hem goed: zonder sleutel zijn bewaarde verslagen niet meer te lezen. |

Haal bij `SESSION_SECRET` en `APP_ORIGIN` het `#` aan het begin van de regel weg.

### De sleutel voor bewaard studentwerk

Beoordeelt een docent een stageverslag of ander studentwerk, dan bewaart LimeOnIt het verslag en de
namen versleuteld bij zijn werk, zodat hij later verder kan (BESLUIT-2026-12-01-2). Daarvoor is één
sleutel voor de hele server nodig, voor alle docenten samen:

```sh
openssl rand -base64 32        # maak de sleutel
# zet hem in .env:  STUDENT_WORK_KEY=<de sleutel>
docker compose up -d           # niet "restart": dat leest .env niet opnieuw
```

**Bewaar een kopie in een wachtwoordmanager.** De back-up van de database bevat de sleutel niet.
Zonder de sleutel zijn de bewaarde verslagen niet meer te lezen, ook niet uit een back-up. Zonder
sleutel werkt de app gewoon, maar bewaart hij geen verslagen.

### Het taalmodel koppelen

- **Claude (Anthropic):** zet `ANTHROPIC_API_KEY`. Dit is de standaard.
- **Een ander model via een OpenAI-compatibele API** (bijvoorbeeld OpenRouter, Mistral, GLM,
  DeepSeek, of een eigen vLLM-server): zet `OPENAI_COMPAT_BASE_URL` en zo nodig
  `OPENAI_COMPAT_API_KEY`.
- **Welke modellen docenten zien**, kies je daarna in de app onder *Beheer → Modellen*.
- Lokale modellen (Ollama, LM Studio) en CLI-agents werken alleen in de ontwikkelomgeving, niet in
  de container.

Let op de AVG: een cloudmodel verwerkt de tekst buiten je eigen server. Zie `wiki/Compliance.md`.

### De database koppelen

De container bewaart de database altijd in `/data/limeonit.db` (`DATABASE_URL` wordt door
`docker-compose.yml` vastgezet). Je kiest alleen **waar** `/data` staat:

- Standaard: het Docker-volume `limeonit-data`. Niets te doen.
- Een map op de server (bijvoorbeeld op een schijf met back-up): zet `LIMEONIT_DATA=/srv/limeonit`
  in `.env`. De map moet schrijfbaar zijn voor gebruiker 1000:
  `sudo mkdir -p /srv/limeonit && sudo chown 1000:1000 /srv/limeonit`.

Een externe databaseserver (PostgreSQL, MySQL) wordt nog niet ondersteund.

### Meerdere instellingen

Eén container kan meerdere instellingen bedienen, elk met een eigen database op hetzelfde volume.
De app kiest de database bij het adres. Zet in `.env`:

```
TENANTS=[{"id":"hsl","hosts":["hsl.limeonit.nl"]},{"id":"hhs","hosts":["hhs.limeonit.nl"]}]
```

- Laat beide adressen in de DNS naar deze server wijzen. Een ander adres krijgt een foutpagina.
- De databases heten `/data/hsl.db` en `/data/hhs.db`; de back-ups staan in `/data/backups/hsl/` en
  `/data/backups/hhs/`.
- Elke instelling heeft haar eigen beheerders. Bij de beheerscripts zeg je welke instelling:
  `docker compose exec -e LIMEONIT_TENANT=hhs app node build/ops/create-admin.js …`. Zonder die
  naam weigert het script.

### Platformbeheer (optioneel)

Wil je instellingen toevoegen, deactiveren en verwijderen in een scherm in plaats van in `.env`,
zet dan ook `PLATFORM_HOST=platform.limeonit.net` (en laat dat adres naar de server wijzen). De
lijst instellingen staat daarna in `/data/institutions.json`; `TENANTS` wordt bij de eerste start
overgenomen en daarna niet meer gelezen. Maak eenmalig je platformaccount:

```sh
docker compose exec -e LIMEONIT_TENANT=platform app node build/ops/create-admin.js --name "…" --email …
docker compose exec -e LIMEONIT_TENANT=platform app node build/ops/set-owner.js --email …
```

Tweestapsverificatie kwijt: `docker compose exec -e LIMEONIT_TENANT=platform app node build/ops/reset-2fa.js --email …`.
Een verwijderde instelling staat 60 dagen in `/data/archive/` en kan zo lang worden teruggezet.

**Het platform in een eigen container (aanbevolen).** Dezelfde image, een tweede container op
dezelfde data. Zet in `.env` `LIMEONIT_SERVES=institutions` en start met
`docker compose --profile platform up -d`. De container `app` bedient dan alleen de scholen
(poort 3000), de container `platform` alleen het platformadres (poort `LIMEONIT_PLATFORM_PORT`,
standaard 3001). Laat je reverse proxy het platformadres naar 3001 sturen; die poort kun je extra
afschermen, bijvoorbeeld alleen vanaf jouw IP. Een nieuwe of gedeactiveerde instelling werkt in de
schoolcontainer meteen, zonder herstart. Beide containers moeten op dezelfde server draaien.

Andere poort dan 3000? Zet `LIMEONIT_PORT=8080` in `.env`.

### Dicteren (optioneel)

Met een microfoonknop spreekt een docent tekst in, in de chat en in elk tekstvak. Een
Whisper-server (whisper.cpp) schrijft het uit, in een eigen container naast LimeOnIt, alleen
bereikbaar voor LimeOnIt. De opname gaat niet naar buiten en wordt niet bewaard.

1. Zet in `.env`: `WHISPER_BASE_URL=http://whisper:8178/v1`
2. Start met het profiel `speech`:

   ```sh
   docker compose --profile speech up -d
   ```

De eerste start downloadt het model (standaard `large-v3-turbo-q5_0`, ongeveer 550 MB) naar het
volume `whisper-models`; dat duurt even. Docker draait op de processor, ook op een Mac (Docker
heeft daar geen toegang tot de GPU). Is uitschrijven te traag, kies dan een kleiner model met
`WHISPER_MODEL=small-q5_1` in `.env`. Zonder het profiel draait LimeOnIt gewoon, zonder
microfoonknop. De browser geeft de microfoon alleen via HTTPS (of op `localhost`).

## 3. Starten

```sh
docker compose up -d
```

De migraties lopen vanzelf bij de eerste start: een leeg volume krijgt meteen de goede tabellen.
Wil je ze los draaien, bijvoorbeeld na een update en vóór de eerste gebruiker:

```sh
docker compose run --rm app node build/ops/migrate.js
```

**Gebruik HTTPS** zodra de app niet alleen op `localhost` draait. In productie is het
inlogcookie `Secure`: via `http://<server-ip>:3000` lukt inloggen dan niet. Zet er een
reverse proxy met een certificaat voor (bijvoorbeeld Caddy, Traefik of nginx) en laat
`APP_ORIGIN` naar dat `https://`-adres wijzen.

Controleer of de app leeft: open `http://localhost:3000/healthz`. Je ziet `{"ok":true}`.
`docker compose ps` toont ook `healthy`.

## 4. De eerste beheerder

Maak een beheerder aan en maak hem eigenaar (superbeheerder):

```sh
docker compose exec app node build/ops/create-admin.js --name "Jouw Naam" --email jij@school.nl
docker compose exec app node build/ops/set-owner.js --email jij@school.nl
```

`create-admin` toont een gegenereerd wachtwoord. Bewaar het meteen, het komt niet terug. Log in op
`APP_ORIGIN/login`. Docenten nodig je uit in de app (*Beheer → Gebruikers*), of met:

```sh
docker compose exec app node build/ops/invite.js --note "Jan de Vries"
```

Bij je eerste bezoek aan *Beheer* stel je tweestapsverificatie in: een code uit een
authenticator-app op je telefoon. Dat is verplicht voor beheerders. Ben je als eigenaar je telefoon
én je herstelcodes kwijt, zet het dan uit op de server en stel het daarna opnieuw in:

```sh
docker compose exec app node build/ops/reset-2fa.js --email jij@school.nl
```

## 5. Bijwerken

```sh
docker compose build      # of: docker load < limeonit.tar.gz
docker compose up -d
```

Maak **vóór** een update een back-up van de database (zie hieronder, één commando). Migraties lopen bij de start.

## 6. Back-up en terugzetten

LimeOnIt maakt **zelf** elke dag een back-up van de database, terwijl de app gewoon doorloopt.
De back-ups staan in `/data/backups` op het volume, als `limeonit-<datum>T<tijd>Z.db`. Er blijven
er zeven van de laatste zeven dagen en één per week van de laatste vier weken; oudere gaan weg.

- Nu meteen een back-up maken (bijvoorbeeld vóór een update):
  `docker compose exec app node build/ops/backup.js`
- Een andere map: zet `BACKUP_DIR` in `.env` (een map binnen de container, bijvoorbeeld op een
  tweede volume). `BACKUP_DIR=off` zet de dagelijkse back-up uit.
- **De back-up bevat de sleutels uit `.env` niet.** Bewaar `STUDENT_WORK_KEY` (en `SESSION_SECRET`)
  apart in een wachtwoordmanager: zonder `STUDENT_WORK_KEY` zijn bewaarde verslagen in een
  teruggezette back-up niet te lezen.
- **Kopieer de back-ups ook van de server af** (bijvoorbeeld met een nachtelijke `rsync` of de
  back-up van je hostingpartij). Gaat de server of de schijf kapot, dan zijn back-ups op dezelfde
  schijf ook weg.

Terugzetten (de app moet stilstaan):

```sh
docker compose stop
docker compose run --rm app node build/ops/restore.js --from /data/backups/limeonit-2026-11-09T02-00-00Z.db
docker compose start
```

`restore.js` controleert eerst of de back-up een gezonde database is en doet anders niets. De
database die hij vervangt, blijft bewaard als `limeonit.db.before-restore-<tijd>`; gooi die weg
als alles goed is. `docker compose exec app ls /data/backups` toont welke back-ups er zijn.

## Problemen

| Wat je ziet | Oplossing |
| --- | --- |
| `SESSION_SECRET must be set …` | Vul `SESSION_SECRET` in `.env` in (en haal het `#` weg). |
| `/healthz` geeft `{"ok":false}` | De database is niet schrijfbaar. Controleer de rechten van `LIMEONIT_DATA`. |
| Een tool meldt dat de sleutel ontbreekt | Zet de sleutel van die aanbieder in `.env` en herstart: `docker compose up -d`. |
| Inloggen lukt niet, je blijft op de inlogpagina | Je opent de app via `http://` op een ander adres dan `localhost`. Zet HTTPS ervoor (zie stap 3). |
| Uitnodigingslinks wijzen naar `localhost` | Zet `APP_ORIGIN` op het echte adres. |

Meer achtergrond voor ontwikkelaars: [`wiki/Deployment.md`](../wiki/Deployment.md).
