# Wochenplan

Wochenplan für acht Personen, fürs Handy. Die App selbst (dieses Repository) enthält **keine Namen und keine Einträge**. Alle Daten liegen in Supabase und sind nur nach Anmeldung sichtbar.

Solange `config.js` leer ist, läuft die App als Demo, nur im eigenen Browser.

## Einrichten

Die Menünamen in Supabase und GitHub können leicht abweichen.

1. **Supabase-Projekt** anlegen, Region **Frankfurt (eu-central-1)**.
2. **SQL Editor:** Inhalt von `supabase/setup.sql` einfügen und einmal ausführen, danach genauso `supabase/pin.sql`, `supabase/acht.sql`, `supabase/zeitraum.sql`, `supabase/protokoll.sql`, `supabase/status.sql`, `supabase/wuensche.sql` und `supabase/zeitfenster.sql`.
3. **Authentication → Sign In / Providers:** „Allow new users to sign up“ **ausschalten**, Mindestlänge für Passwörter auf 12 setzen.
4. **Edge Functions:** neue Funktion **`anmelden`**, Inhalt von `supabase/functions/anmelden/index.ts`, „Verify JWT“ ausschalten. Unter Secrets `APP_ORIGIN` eintragen (z. B. `https://konto.github.io`, ohne Pfad).
5. **SQL Editor:** die acht Namen eintragen. Heraus kommt zu jedem ein Startcode, 14 Tage gültig. Nur dort ausführen, nicht in eine Datei im Repository schreiben:
   ```sql
   select * from personen_anlegen('NAME 1', 'NAME 2', 'NAME 3', 'NAME 4', 'NAME 5', 'NAME 6', 'NAME 7', 'NAME 8');
   ```
6. **`config.js`:** Projekt-URL und den **publishable/anon** key eintragen. Niemals den secret/service_role key.
7. **GitHub:** Settings → Pages → Branch `main`, Ordner `/ (root)`. Bei privatem Repository braucht Pages einen bezahlten GitHub-Tarif. Ein öffentliches Repository ist hier vertretbar, weil keine Personendaten darin liegen.
8. Jede Person öffnet die App, gibt Name und Startcode ein und wählt ihre PIN (6 Ziffern). Danach fragt die App auf diesem Handy nur noch nach Name und PIN.

9. **Probe mit zwei Handys:** Eintrag auf einem ändern, er muss auf dem anderen nach wenigen Sekunden erscheinen (spätestens nach einer Minute).

## Push aufs Handy (optional)

Ohne diesen Teil gibt es Hinweise nur in der geöffneten App und an der Glocke.

1. `schluessel.html` öffnen und ein Schlüsselpaar erzeugen.
2. Öffentlichen Schlüssel in `config.js` bei `VAPID_PUBLIC` eintragen.
3. Supabase → Edge Functions → neue Funktion **`push`**, Inhalt von `supabase/functions/push/index.ts`. „Verify JWT“ ausschalten, die Funktion prüft die Anmeldung selbst.
4. Supabase → Edge Functions → Secrets: `VAPID_PUBLIC`, `VAPID_PRIVATE`, `VAPID_SUBJECT` (Adresse der App, beginnt mit `https://`) und `APP_ORIGIN` (z. B. `https://konto.github.io`, ohne Pfad).
5. Auf jedem Handy: Profil → Benachrichtigungen → Einschalten. **iPhone:** vorher in Safari „Teilen → Zum Home-Bildschirm“ und die App von dort öffnen.

## Cartoon-Figuren

Bilder in den Ordner `avatare/` legen und in `avatare.js` eintragen. Danach erscheint die Auswahl im Profil. Keine echten Fotos verwenden, die Dateien können öffentlich sein.

## PIN vergessen oder Handy verloren

Im SQL Editor einen neuen Startcode für den Platz (1 bis 8) erzeugen. Alte Geräte werden dabei abgemeldet, spätestens nach einer Stunde:
```sql
select neuer_startcode(3);
```

## Schutz

- Anmeldung mit Name + PIN. Nach 5 Fehlversuchen ist 15 Minuten Pause, danach jeweils doppelt so lang (höchstens 24 Stunden). Die PIN wird nirgends gespeichert.

- Ohne Login und Zuordnung zu einem Platz ist nichts lesbar.
- Geschrieben wird nur über `set_entry` und `set_entries` (Zeitraum). Wer und wann setzt die Datenbank, nicht das Handy.
- Das Protokoll kann in der App niemand ändern oder löschen. Wer Zugang zum Supabase-Projekt hat, kann alles sehen und ändern. Dieses Konto mit Zwei-Faktor-Anmeldung sichern.
- Jede Person sieht im Protokoll nur Änderungen an den eigenen Einträgen. Genau ein Platz darf alles sehen, festgelegt im SQL Editor: `select protokoll_alles(PLATZ);`
- Wünsche zur App sieht nur, wer sie geschrieben hat, dazu die Plätze aus `select wuensche_leser(1, 2);` (SQL Editor).
- Push-Nachrichten nennen keinen Status.
- **„Krank“ ist ein Gesundheitsdatum** (Art. 9 DSGVO). Bei Nutzung im Betrieb vorher mit Arbeitgeber bzw. Datenschutz klären: Rechtsgrundlage, Auftragsverarbeitung mit Supabase und Löschfrist.
- Das Protokoll wächst unbegrenzt. Altes löschen (im SQL Editor): `delete from change_log where changed_at < now() - interval '12 months';`

## Ändern

Nach jeder Änderung an `app.js`, `app.css`, `config.js` oder `avatare.js` die Nummer `?v=` in `index.html` erhöhen, damit Handys die neue Fassung laden.
