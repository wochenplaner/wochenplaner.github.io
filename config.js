// Diese drei Werte sind öffentlich gedacht. Den Schutz übernehmen Anmeldung und Datenbankregeln.
// NIEMALS hier eintragen: "service_role"/"secret" key, privater VAPID-Schlüssel, Passwörter, Namen.
// Alles leer = Demo-Modus (Daten nur in diesem Browser).
window.PLAN_CONFIG = {
  SUPABASE_URL: "",
  SUPABASE_KEY: "",
  VAPID_PUBLIC: ""
};
