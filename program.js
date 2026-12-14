// Piano di 6 mesi. Prescrizioni: [range, serie, ripetizioni, recupero (s), moltiplicatore del peso]
const GOALS = {
  hypertrophy: { title: "Crescita muscolare", short: "Crescita", subtitle: "Tensione meccanica e volume progressivo per aumentare la massa muscolare." },
  strength: { title: "Forza", short: "Forza", subtitle: "Carichi elevati, basse ripetizioni e recuperi ampi per sviluppare forza." },
  definition: { title: "Definizione", short: "Definizione", subtitle: "Recuperi più brevi e mantenimento dei carichi per sostenere la densità di lavoro." }
};
const WEEKS = ["1–4", "5–8", "9–12", "13–16", "17–20", "21–24"];
const RAW = {
  hypertrophy: [
    ["Adattamento Anatomico", "Base tecnica, controllo eccentrico e preparazione articolare al volume.", ["10–12", 3, 10, 90, .86], ["12–15", 3, 15, 60, .85], [
      "Fondamentali: controllo del movimento e buffer di 2–3 ripetizioni.", "Complementari: ricerca del controllo muscolare con recuperi contenuti (60s).", "Aumenta il carico quando tutte le serie risultano fluide."]],
    ["Costruzione Base", "Aumento graduale dei carichi mantenendo un buon volume allenante.", ["8–12", 3, 10, 90, .93], ["12–15", 3, 12, 60, .92], [
      "Fondamentali: piccoli incrementi (+1–2,5 kg) mantenendo tecnica pulita.", "Complementari: mantieni recuperi intorno ai 60 secondi.", "Valuta una seduta leggera alla fine della settimana 8 se serve."]],
    ["Ipertrofia — Blocco 1", "Più serie sugli esercizi chiave per stimolare la crescita muscolare.", ["8–10", 4, 8, 105, 1], ["10–15", 3, 12, 65, 1], [
      "Fondamentali: 4 serie con recupero di circa 105 secondi.", "Complementari: 3 serie per rifinire il volume sui gruppi muscolari.", "Sostieni il recupero con sonno regolare e nutrizione adeguata."]],
    ["Ipertrofia — Blocco 2", "Progressione del carico totale sollevato e consolidamento della massa.", ["6–10", 4, 8, 120, 1.06], ["10–12", 4, 12, 70, 1.05], [
      "Fondamentali: recupero fino a 2 minuti per sostenere carichi più alti.", "Complementari: aumenta il volume a 4 serie con recuperi misurati.", "Confronta il carico totale con l'ultima sessione."]],
    ["Carico e Densità", "Carichi più sostenuti sulle serie centrali per alzare il livello di stimolo.", ["6–8", 4, 6, 120, 1.10], ["10–12", 3, 10, 65, 1.08], [
      "Fondamentali: priorità alla qualità tecnica sulle serie più pesanti.", "Complementari: mantieni tensione continua senza slanci.", "Registra ogni variazione di kg o ripetizioni nello storico."]],
    ["Consolidamento e Scarico", "Consolidamento dei risultati del semestre e settimana di scarico finale.", ["8–10", 3, 8, 90, 1.05], ["12–15", 3, 12, 60, 1.02], [
      "Settimane 21–23: consolida i carichi raggiunti senza forzare.", "Settimana 24: riduci serie o carichi per recuperare a fondo.", "Prepara il ciclo successivo partendo dai nuovi carichi consolidati."]]
  ],
  strength: [
    ["Tecnica e Base", "Efficienza del gesto motorio, assetto posturale e tenuta sotto carico.", ["6–8", 3, 8, 135, .90], ["10–12", 3, 12, 75, .88], [
      "Fondamentali: traiettorie stabili e recuperi ampi (oltre 2 minuti).", "Complementari: supporto articolare e muscolare con buffer 2.", "Usa serie di avvicinamento progressive sul primo esercizio."]],
    ["Accumulo di Forza", "Aumento progressivo dei carichi con recuperi ampi e ripetizioni controllate.", ["5–8", 4, 6, 150, .96], ["8–12", 3, 10, 75, .94], [
      "Fondamentali: 4 serie con recupero di 2,5 minuti per qualità del gesto.", "Complementari: volume accessorio controllato senza affaticare i fondamentali.", "Evita serie portate a cedimento totale."]],
    ["Forza — Blocco 1", "Carichi più alti e focus sull'accelerazione della fase concentrica.", ["4–6", 4, 5, 165, 1.05], ["8–10", 3, 10, 80, 1], [
      "Fondamentali: spinta decisa e recuperi intorno ai 2 minuti e 45 secondi.", "Complementari: mantieni tecnica pulita senza eccessi di fatica.", "Confronta i carichi massimi di esercizio con la sessione precedente."]],
    ["Forza — Blocco 2", "Consolidamento di carichi pesanti con margine tecnico controllato.", ["4–6", 4, 4, 165, 1.10], ["8–10", 3, 8, 80, 1.05], [
      "Fondamentali: lascia 1–2 ripetizioni di buffer per proteggere tecnica e articolazioni.", "Complementari: consolida i carichi accessori con recuperi regolari.", "Valuta uno scarico leggero al termine del blocco."]],
    ["Intensificazione Massima", "Picco di intensità del semestre con ripetizioni basse e recuperi completi.", ["3–5", 5, 4, 180, 1.16], ["8–10", 3, 8, 75, 1.08], [
      "Fondamentali: 5 serie con recupero fino a 3 minuti sulle alzate principali.", "Complementari: volume leggero-moderato per non sottrarre energie.", "Interrompi la serie se la traiettoria perde qualità."]],
    ["Consolidamento e Scarico", "Fissaggio dei nuovi carichi e scarico programmato per chiudere il ciclo.", ["5–6", 3, 5, 135, 1.08], ["10–12", 3, 10, 75, 1.02], [
      "Settimane 21–23: consolida i carichi senza cercare massimali improvvisati.", "Settimana 24: riduci il volume per scaricare il sistema nervoso.", "Salva le sessioni nello storico per tracciare i nuovi riferimenti."]]
  ],
  definition: [
    ["Condizionamento e Tecnica", "Ripetizioni controllate e recuperi misurati per costruire resistenza di base.", ["10–12", 3, 12, 75, .86], ["12–15", 3, 15, 50, .85], [
      "Fondamentali: recupero di circa 75 secondi per mantenere qualità tecnica.", "Complementari: pause brevi (50s) per sostenere ritmo e densità.", "Abbina l'allenamento a una routine quotidiana attiva."]],
    ["Resistenza e Densità", "Aumento della densità di lavoro mantenendo buona qualità esecutiva.", ["10–12", 3, 10, 70, .92], ["12–15", 3, 15, 45, .90], [
      "Fondamentali: difendi i carichi con recuperi intorno ai 70 secondi.", "Complementari: recuperi brevi (45s) per mantenere elevato il ritmo.", "Monitora il livello di energia generale durante la settimana."]],
    ["Mantenimento Carichi — Blocco 1", "Difesa della massa magra e dei carichi con volume ben gestito.", ["8–12", 4, 10, 75, .96], ["12–15", 3, 12, 50, .94], [
      "Fondamentali: 4 serie per preservare lo stimolo sulla forza di base.", "Complementari: ritmo costante con recupero di 50 secondi.", "Evita di tagliare troppo il volume se i carichi calano rapidamente."]],
    ["Mantenimento Carichi — Blocco 2", "Consolidamento del carico totale sollevato in fase di controllo calorico.", ["8–10", 4, 8, 75, 1], ["12–15", 3, 12, 50, .96], [
      "Fondamentali: mantieni il carico sulle serie chiave lasciando 1–2 rep di margine.", "Complementari: concentra il lavoro sulle zone da rifinire.", "Confronta il carico di ogni esercizio con l'ultima sessione."]],
    ["Qualità e Controllo", "Precisione esecutiva, controllo del tempo sotto tensione e recuperi brevi.", ["8–10", 3, 10, 65, .96], ["12–15", 3, 15, 45, .94], [
      "Fondamentali: fase eccentrica controllata senza perdere assetto.", "Complementari: recuperi brevi (45s) con esecuzione precisa.", "Registra regolarmente le sedute per monitorare la costanza."]],
    ["Chiusura e Scarico", "Consolidamento finale e settimana di scarico per recuperare pienamente.", ["10–12", 3, 10, 75, .92], ["12–15", 3, 12, 50, .90], [
      "Settimane 21–23: mantieni la regolarità senza forzare al limite.", "Settimana 24: riduci carichi o serie per favorire il recupero.", "Pianifica il prossimo ciclo in base al nuovo obiettivo."]]
  ]
};
const rx = ([range, sets, reps, rest, mult]) => ({ range: range + " rep", sets, reps, rest, mult });
const PHASES = Object.fromEntries(Object.entries(RAW).map(([g, list]) => [g, list.map((p, i) => ({
  month: i + 1, weeks: "Settimane " + WEEKS[i], title: p[0], focus: p[1], fundamental: rx(p[2]), complementary: rx(p[3]), rules: p[4]
}))]));

// Schede iniziali: [nome, ruolo, recupero, ripetizioni, pesi]
const SAMPLE = [
  ["Giorno 1 - Petto e Tricipiti", [["Panca piana bilanciere", "fundamental", 105, 8, [50, 55, 55, 55]], ["Spinte manubri inclinata", "complementary", 65, 12, [18, 20, 20]], ["Pushdown ai cavi", "complementary", 65, 12, [20, 22.5, 22.5]]]],
  ["Giorno 2 - Dorso e Bicipiti", [["Rematore bilanciere", "fundamental", 105, 8, [45, 50, 50, 50]], ["Lat machine", "complementary", 65, 12, [45, 50, 50]]]],
  ["Giorno 3 - Gambe e Glutei", [["Squat bilanciere", "fundamental", 105, 8, [60, 65, 65, 65]], ["Leg press", "complementary", 65, 12, [100, 110, 110]]]],
  ["Giorno 4 - Spalle e Core", [["Lento avanti manubri", "fundamental", 105, 8, [16, 18, 18, 18]], ["Alzate laterali", "complementary", 65, 12, [8, 10, 10]]]]
];
const sampleDays = () => SAMPLE.map(([title, exs]) => ({ title, exercises: exs.map(([name, role, rest, reps, w]) => ({
  name, role, rest, mult: 1, sets: w.map(kg => ({ reps, kg, done: false }))
})) }));
