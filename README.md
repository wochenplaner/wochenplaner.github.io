# Schichtplan

Wochenplan für fünf Personen, fürs Handy. Die App selbst (dieses Repository) enthält **keine Namen und keine Einträge**. Alle Daten liegen in Supabase und sind nur nach Anmeldung sichtbar.

Solange `config.js` leer ist, läuft die App als Demo, nur im eigenen Browser.

## Einrichten

Die Menünamen in Supabase und GitHub können leicht abweichen.

1. **Supabase-Projekt** anlegen, Region **Frankfurt (eu-central-1)**.
2. **SQL Editor:** Inhalt von `supabase/setup.sql` einfügen und einmal ausführen.
3. **Authentication → Sign In / Providers:** „Allow new users to sign up“ **ausschalten**, Mindestlänge für Passwörter auf 12 setzen.
4. **Authentication → Users → Add user:** fünf Logins anlegen, jeweils mit eigenem Startpasswort.
5. **SQL Editor:** jedes Login einem Platz zuordnen. Nur dort ausführen, nicht in eine Datei im Repository schreiben:
   ```sql
   select person_einrichten(1, 'e-mail der person', 'Anzeigename');
   ```
6. **`config.js`:** Projekt-URL und den **publishable/anon** key eintragen. Niemals den secret/service_role key.
7. **GitHub:** Settings → Pages → Branch `main`, Ordner `/ (root)`. Bei privatem Repository braucht Pages einen bezahlten GitHub-Tarif. Ein öffentliches Repository ist hier vertretbar, weil keine Personendaten darin liegen.
8. Jede Person meldet sich an und ändert im Profil ihr Startpasswort.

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

## Schutz

- Ohne Login und Zuordnung zu einem Platz ist nichts lesbar.
- Geschrieben wird nur über `set_entry`. Wer und wann setzt die Datenbank, nicht das Handy.
- Das Protokoll kann in der App niemand ändern oder löschen. Wer Zugang zum Supabase-Projekt hat, kann alles sehen und ändern. Dieses Konto mit Zwei-Faktor-Anmeldung sichern.
- Push-Nachrichten nennen keinen Status.
- **„Krank“ ist ein Gesundheitsdatum** (Art. 9 DSGVO). Bei Nutzung im Betrieb vorher mit Arbeitgeber bzw. Datenschutz klären: Rechtsgrundlage, Auftragsverarbeitung mit Supabase und Löschfrist.
- Das Protokoll wächst unbegrenzt. Altes löschen (im SQL Editor): `delete from change_log where changed_at < now() - interval '12 months';`

## Ändern

Nach jeder Änderung an `app.js`, `app.css`, `config.js` oder `avatare.js` die Nummer `?v=` in `index.html` erhöhen, damit Handys die neue Fassung laden.
