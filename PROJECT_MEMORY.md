# Workspace ITS — Project Memory & Architecture Reference (`PROJECT_MEMORY.md`)

> **Scopo di questo file**: Questo documento funge da memoria storica e tecnica persistente del progetto **Workspace ITS**. Deve essere consultato e mantenuto aggiornato ad ogni modifica importante così da conservare sempre il contesto completo su architettura, regole account, struttura dati Firebase, editor degli appunti e preferenze dell'utente anche tra sessioni diverse o dopo la compattazione della chat.

---

## 1. Informazioni Generali & Versione
- **Nome Applicazione**: `Workspace ITS`
- **Versione Attuale**: `v4.4.0` (`APP_VERSION` in `src/utils/editorTools.ts`, mostrata nel badge versione e nella Top Bar IDE).
- **REGOLA OBBLIGATORIA DI VERSIONING SEMANTICO (`vMAJOR.MINOR.PATCH`)**: **Ad ogni modifica al codice, aggiornare sempre `APP_VERSION` in `src/utils/editorTools.ts` (e `PROJECT_MEMORY.md`) scegliendo la cifra in base all'importanza dell'intervento**:
  - **PATCH (`+0.0.1` — ultima cifra, es. `v4.3.0` → `v4.3.1`)**: piccoli ritocchi grafici/CSS, fix di bug minori, aggiustamenti di testi, icone o micro-migliorie.
  - **MINOR (`+0.1.0` — cifra centrale, azzerando PATCH, es. `v4.3.0` → `v4.4.0`)**: nuove funzionalità, nuovi pannelli/modali, integrazioni di rilievo o restyling importanti di una sezione.
  - **MAJOR (`+1.0.0` — prima cifra, azzerando MINOR e PATCH, es. `v4.3.0` → `v5.0.0`)**: cambiamenti enormi di architettura, rivoluzione completa dell'interfaccia o riscrittura di sistemi core.
- **Interfaccia Reversibile `"IDE Studio"` vs `"Classico Workspace ITS"` (`v4.1.0` → `v4.4.0`)**:
  - **Default attivo**: **`IDE Studio`** (`uiStyle: 'ide'`, `ideThemeMode: 'dark'`) ispirato a VS Code / `khriii/its-study-assistant`, con Top Header unificata 48px (`IdeTopHeader.tsx`: selettore materia con pallino colorato e switch Personale/Stanze, `>_ Comandi rapidi... Ctrl+K` con filtro rapido materie `>u`, menu `Finestre 3/3` con toggle finestre + **Layout Rapidi** `Studio Base` / `Lettura Slide` / `Ripasso Impilato` / `Focus Editor` / `Tutto Aperto`, toggle `Chiaro/Scuro` anche dentro il menu profilo).
  - **Windowing & Docking completo (`v4.2.0`)**: Motore CSS Grid zero-remount (`computeIdeGridPlacement` + `moveIdePanel` in `src/utils/ideTheme.ts`) che permette di trascinare gli header di `EXPLORER`, `EDITOR` e `AI CHAT` per spostarli a sinistra/destra, impilarli verticalmente sopra/sotto o unirli in **schede VS Code** (`.ide-dock-tabbar`) con switch `⬓` impilato/schede, **massimizza (`⤢` + `Esc`)**, **chiudi (`✕`)**, **barra laterale Explorer comprimibile a 42px (`◧`)** e **Cartelle Explorer** con drag-and-drop delle note.
  - **Explorer Drag-and-Drop avanzato & Unificazione Grafica Totale (`v4.4.0`)**:
    - **Feedback trascinamento file e cartelle nell'Explorer (`.ide-explorer-row` & cartelle)**: cursore `grab`/`grabbing` (anche globale via `body.ide-explorer-dragging`), maniglia grip `⋮⋮` su hover, custom drag ghost stilizzato con ombra esterna (`createExplorerDragGhost`), ombra esterna + bordo tratteggiato sull'elemento trascinato, banner drop-zone dedicata `"Rilascia qui per spostare nella Root"`, badge `"Rilascia qui"` e cornice luminosa blu sulle cartelle target (senza flickering `onDragLeave`), più **riordino drag-and-drop delle cartelle** (`reorderIdeFolders` + `groupPagesByFolder` order-preserving in `src/utils/ideTheme.ts`) con linea blu di inserimento sopra/sotto.
    - **Unificazione grafica totale IDE Studio (Dark `#1e1e1e`/`#252526` & Light `#ffffff`/`#f8fafc`)**: Command Palette `Ctrl+K` con intestazioni gruppo monospace, icone SVG pulite e selezione piatta senza bordi laterali spessi; Materiali & Slide con icone SVG semantiche, metadata monospace senza pillole e bottoni piatti; Calendario Studi rifattorizzato senza stili inline scuri (tutte le 4 viste Giorno/Settimana/Mese/Agenda, guida sincronizzazione scuola, banner API, card piatte con 1px border e pallini colore categoria, `color-scheme` nativo); unificazione completa di Custom Dialog, Aggiungi Materiale, Anteprima PDF, Codice/Formule, Meteo, Drive Sync, Sync/Backup/Admin/Stanze, Widget Dock e Auth Gate/Loading — mantenendo 100% reversibile la modalità `Classico Workspace ITS`.
  - **Reversibilità in 1 clic**: Da **⚙️ Impostazioni → Aspetto** (oppure dal menu Profilo o `Ctrl+K`) si può tornare istantaneamente allo stile **`Classico Workspace ITS`** (`uiStyle: 'classic'`) e viceversa senza perdere alcun dato; le preferenze (`uiStyle`, `ideThemeMode`, `ideWindows`, `ideColumns`, `ideCollapsedExplorer`, `ideFoldersBySubject`) sono salvate in `localStorage` e sincronizzate su Cloud Firestore (`users/{uid}`). Utilità pure in `src/utils/ideTheme.ts` + test `src/utils/ideTheme.test.ts`.
- **PWA & Routing**:
  - Configurata con `vite.config.ts` (`base: './'`, `manifest: false` per evitare doppi manifest), `public/manifest.json` (`start_url: './'`, `scope: './'`), `public/sw.js` e cattura anticipata di `beforeinstallprompt` in `index.html` (`window.__deferredPwaPrompt`) per funzionare sia su AI Studio sia su GitHub Pages (`https://iqfeb888.github.io/...`) senza errori 404.
  - Hook `src/hooks/usePWAInstall.ts` + `handleInstallAppClick`: su PC attiva immediatamente il prompt di installazione nativo in alto del browser (`promptInstall()`). Se il browser blocca l'evento automatico (come Opera GX/Opera di default o quando l'app è già installata), mostra il modale guida con le istruzioni per l'icona nella barra indirizzi o la scelta facoltativa di scaricare il Launcher Desktop.

---

## 2. Autenticazione, Approvazione Utenti, Regole Super Admin & Protezione Quota Firestore
- **Database Firestore Principale**: `ai-studio-workspaceits-3bed4683-d225-4e08-9dfa-deedfa0b0a7d` sul progetto `workspace-its-10786` (`primaryFirestoreConfig` in `src/firebase.ts`).
- **Circuit Breaker Quota Firestore (`isCloudQuotaExhausted` / `markCloudQuotaExhausted` in `src/firebase.ts`)**:
  - Se il piano gratuito giornaliero di Firestore supera la quota (`resource-exhausted` / `Quota exceeded.`), l'app disattiva immediatamente la rete Firestore (`disableNetwork(db)`) per bloccare i tentativi ripetuti di backoff, scollega i listener `onSnapshot` e passa in automatico alla **Modalità Locale (`localStorage`)** senza lanciare eccezioni bloccanti né disconnettere l'utente.
- **Super Admin (Unico Amministratore)**:
  - Email: `beccalli.fabio4@gmail.com` (`SUPER_ADMIN_EMAILS` in `src/services/workspaceService.ts` e `isAdmin()` in `firestore.rules`).
  - Qualsiasi altro account (inclusi altri account con lo stesso nome) **NON** è amministratore e richiede l'approvazione manuale del Super Admin.
- **Sessione Isolata per Google Calendar Personale (`calendarAuth`)**:
  - In `src/firebase.ts`, `calendarAuth` usa un'istanza Firebase secondaria isolata con `inMemoryPersistence` (`CalendarOAuthClient`) sul progetto `workspace-its-10786` (dove i domini dell'app sono già autorizzati). Questo permette di collegare un account `@gmail.com` personale solo per leggere/sincronizzare Google Calendar senza mai disconnettere o sostituire la sessione principale dell'utente nell'app.

---

## 3. Editor degli Appunti (`#notes-area`), Drag & Drop FLIP Schede & Strumenti Studio Avanzati (`v4.0.0`)
L'editor `#notes-area` in `src/App.tsx` (supportato da `src/utils/editorTools.ts`, `src/utils/studyTools.ts`, `src/utils/mindMapGraph.ts` e `src/utils/sqlEngine.ts`) include:
1. **Riordino Schede Drag-and-Drop FLIP Fluido (`reorderPagesList` + `useLayoutEffect`) & Scorrimento Laterale Direzionale (`computeTabSlideDirection`)**:
   - Ogni scheda nella barra `.vscode-tabs-bar` (sia Personale sia Stanze Condivise) scambia posizione **live durante il trascinamento** con animazione CSS FLIP (`translate3d` 260ms `cubic-bezier(0.22, 1, 0.36, 1)`) stile browser moderni e salva l'ordine finale (`order: 0..n-1`) su `localStorage` e Firestore.
   - Il cambio scheda o materia esegue lo scorrimento laterale direzionale (`note-slide-from-right` / `note-slide-from-left`).
2. **Suite Strumenti di Studio (`src/components/`)**:
   - **🧠 Studio Flashcard 3D & Quiz (`StudyReviewModal.tsx`)**: accessibile direttamente dal **menu laterale (`.apps-grid`)** e dalla **barra superiore (`.tabs-container`)** oltre a `Ctrl+K`. Layout a 2 colonne con **pulsante Zoom a schermo intero** (`⤢`/`⤡`) in alto a destra accanto alla `✕`. All'apertura **non genera nulla automaticamente** e nessuna pagina parte spuntata: cliccare il nome o la checkbox di una scheda nella barra sinistra la seleziona/deseleziona e la generazione (`gemini-3.6-flash` + fallback locale) parte **solo premendo Genera**. Ogni flashcard mostra **badge con icona + bordo colorato** (Verde `✓ So bene` / Ambra `↻ Da ripassare`) sia sul fronte sia sul retro, accompagnato da una **barra di pallini numerati cliccabili**; lo stesso vale per i **Quiz** con stato automatico (Verde `✓ Esatta` / Rosso `✕ Errata`). Include **Storico Sessioni persistente** (`ws_study_review_history_v1` in `localStorage`) per entrambe le modalità.
   - **🗺️ Studio Mappa Concettuale Interattiva (`MindMapModal.tsx` + `src/utils/mindMapGraph.ts`)**: accessibile direttamente dalla **barra superiore (`.tabs-container`)**, dal **menu laterale (`.apps-grid`)** e da `Ctrl+K`. Layout a 2 colonne con barra sinistra di **selezione multipla delle schede (checkbox)** e **Storico Mappe persistente** (`ws_mindmap_history_v1`). Supporta **generazione AI dedicata con `gemini-3.6-flash`** + **Estrazione Rapida Locale** + **Mappa Libera da zero**, **pulsante Fullscreen** accanto alla `✕`, **zoom esteso dal 25% fino al 500%** (rotella + pulsanti) e **Modalità Modifica integrata (pulsante matita `Modifica`)** per trascinare liberamente le box, ridimensionarle (preset `S/M/L/XL`, `A−/A+` e maniglia angolare), cambiare colori (8 tinte), modificare titolo e contenuto, creare/stilizzare/eliminare collegamenti Bézier, riordinare automaticamente il layout ed esportare in `.svg`.
   - **⚡ Command Palette (`CommandPaletteModal.tsx`, `Ctrl+K`)**: ricerca istantanea su schede, materie, PDF/materiali, azioni rapide e creazione diretta di promemoria in calendario. **Selezione tastiera (`↑`/`↓`) e hover mouse disaccoppiati con colori distinti**: Indaco/Viola con barra laterale sinistra e badge `↵ Invio` per la selezione attiva da tastiera vs Turchese/Teal per il solo passaggio del mouse.
   - **🎙️ Dettatura Vocale Lezioni (`VoiceDictationBar.tsx`)**: trascrizione vocale live Web Speech API (`it-IT`) con onde audio animate, inserimento diretto negli appunti o riordino automatico con `gemini-3.6-flash`.
   - **🔀 Vista Split-Screen (`SplitScreenPane.tsx`)**: apre a destra dell'editor un'altra scheda di appunti (di qualsiasi materia) oppure una dispensa PDF / immagine dalla libreria Materiali.
   - **📄 Esportazione Dispensa (`ExportDispensaModal.tsx`)**: esporta la singola scheda o l'intera materia con copertina universitaria, indice/sommario automatico e 3 temi in **PDF professionale (stampa)**, **Word (`.doc`)** e **Markdown (`.md`)**.
3. **Box Codice, Bash Locale, SQL Relazionale & Routing Modelli Gemini (`src/services/geminiService.ts`)**:
   - Interprete Bash locale (`runBashLocally`), SQL relazionale (`sqlEngine.ts`), conversione Chat -> Box Codice/Formule/Citazioni (`convertAiMarkdownToNoteHtml`), modifica in-place (`applyTargetedBoxReplacement`).
   - I modelli visibili nel selettore Chat restano sempre `3.8 Flash`, `3.8 Pro` e `3.6 Flash`: la Chat AI utilizza **esattamente il modello selezionato** dall'utente (nessuna riscrittura verso `gemini-2.5-flash`), mentre Flashcard, Quiz e Dettatura Vocale usano `gemini-3.6-flash`.
4. **Persistenza Scroll, Incolla Intelligente, Foto 8 Maniglie & Barra Collassabile**:
   - Persistenza `scrollTop` per scheda, incolla testo prioritario su screenshot, cornice ridimensionamento foto/disegni a 8 maniglie, collasso barra strumenti appunti.

---

## 4. Calendario Studi & Lezioni (`StudyCalendarPanel.tsx`), Viste Giorno/Settimana/Mese/Agenda & AI Chat Integration
- **4 Viste Calendario (`Giorno`, `Settimana`, `Mese`, `Agenda`)** con propagazione Firestore protetta contro loop (`syncedCalendarIdsRef`) e comandi vocali/testuali in Chat AI (`parseCalendarChatCommand`, `answerCalendarQueryLocally`).




