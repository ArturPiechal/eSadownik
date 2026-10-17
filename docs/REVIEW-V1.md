# eSadownik: review projektu i wizja v1

> Review stanu z 2026-10-04 (commit `78044ad` + niezacommitowane zmiany). Stan funkcjonalny opisuje [README](../README.md).
> Ścieżki w tym dokumencie są względne do `eSadownik/` (folder projektu Expo).

---

## TL;DR

Prototyp ma dobry instynkt produktowy: rejestr zabiegów pod PIORiN, status karencji na kwaterze, okno opryskowe, import starego sezonu. Wygląda spójnie. Pod spodem to jednak **„ekrany, które bezpośrednio gadają z bazą”**:

- nie ma warstwy danych, typów ani obsługi błędów,
- schemat i logika biznesowa siedzą w panelu Supabase, poza repo,
- model danych za słabo odwzorowuje to, czego wymaga ewidencja (dawka/ha, powierzchnia zabiegu, mieszaniny, data zabiegu),
- sekrety są w gicie,
- nie ma trybu offline, choć aplikacja jest do pracy w sadzie.

Lepiej nie łatać tego kodu, tylko **zacząć v1 od nowa** i zabrać z niego: zamysł, wygląd/tokeny, przepływy ekranów i listę funkcji.

---

## 1. Problemy krytyczne (napraw przed czymkolwiek innym)

### 1.1 Sekrety w repozytorium
- **Klucz WeatherAPI jest wpisany w kod** w dwóch miejscach: `app/(tabs)/index.tsx:55` i `app/(tabs)/tasks.tsx:60`. Jest w historii gita i w każdym zbudowanym APK.
- **`.env` jest commitowany** (`.gitignore` ignoruje tylko `.env*.local`). Anon key Supabase jest z założenia publiczny, ale tylko wtedy, gdy RLS jest poprawny (zob. 1.2). Nawyk jest zły.
- ➡️ Zrotuj klucz WeatherAPI. Dodaj `.env` do `.gitignore` i commituj `.env.example`. Wywołania pogody puszczaj przez backend (Edge Function), albo użyj Open-Meteo, które nie wymaga klucza.

### 1.2 Bezpieczeństwo danych zależy wyłącznie od RLS, a RLS nie jest w repo
- `manage-sectors.tsx:50` usuwa `sectors` po samym `id`, `tasks.tsx:151-154` aktualizuje `user_tasks` po samym `id`, a `app/profile.tsx:59,96` robi `upsert` na `profiles` z `id` z klienta. Wszystkie listy filtrują po `user_id` **po stronie klienta**.
- Jeśli któraś tabela ma wyłączony RLS albo dziurawą politykę, każdy zalogowany użytkownik może czytać i modyfikować cudze dane. Z kodu nie da się tego sprawdzić.
- ➡️ Wyciągnij schemat i polityki do repo (`supabase db pull`) i przejrzyj je. W v1 wszystkie polityki, widoki i funkcje trzymaj jako migracje w gicie.

### 1.3 Usuwanie kwatery a dane ewidencyjne
- Usunięcie kwatery (`manage-sectors.tsx:50`) to twardy `DELETE`. Zależnie od FK w bazie albo się wysypie (zabiegi wskazują na kwaterę), albo kaskadowo **skasuje historię zabiegów**, którą prawo każe przechowywać (przyjmuje się 3 lata, do weryfikacji).
- ➡️ W v1: soft delete / archiwizacja (`archived_at`), a zabiegi praktycznie niemutowalne (korekta zamiast kasowania, z audytem).

### 1.4 Rejestr zabiegów nie zawiera tego, czego wymaga ewidencja
Ewidencja ŚOR (rozporządzenie 1107/2009 art. 67 i polska ustawa o ŚOR) wymaga mniej więcej: **nazwy środka, daty zabiegu, dawki, uprawy i powierzchni/obszaru zabiegu oraz przyczyny zastosowania**. Dokładną listę pól sprawdź w aktualnych przepisach. Obecny model:
- **Data zabiegu zawsze = „teraz”** (`add-treatment.tsx:83`). Nie da się wpisać zabiegu wykonanego wczoraj, a tak sadownicy uzupełniają zeszyt.
- **Dawka w złych jednostkach.** Kalkulator trzyma „ilość produktu w kg” i „ilość wody w L” na cały zbiornik, a w etykietach dawki są **na hektar** (kg/ha albo L/ha). Środki płynne są w litrach, a UI zawsze mówi „kg”. Stężenie `kg / L * 100` miesza jednostki. PDF pisze „kg/L”, co jest niejednoznaczne.
- **Brak powierzchni zabiegu.** Nie zapisuje się, ile ha faktycznie opryskano.
- **Brak mieszanin zbiornikowych.** Jeden zabieg to dokładnie jeden środek, a w sadzie standardem są 2-3 środki w jednym zbiorniku.
- **Nie da się edytować ani skorygować zabiegu** i nie ma nawet listy zabiegów w aplikacji. Widać je tylko w PDF.
- Raport ma na sztywno „Sezon 2026” (`reports.tsx:114,181`) i drukuje wszystkie zabiegi z całej historii, bez filtra po sezonie.

### 1.5 Logika karencji i zadań automatycznych jest niewidoczna
`dashboard_sectors.status_text` i `automatic_tasks` to logika biznesowa (pewnie najcenniejsza w projekcie), która żyje tylko w panelu Supabase. Nie ma jej w repo, nie ma testów ani wersjonowania. Aplikacja dopasowuje status po **tekście** (`text.startsWith('karencja')`, `index.tsx:84`). Zmiana napisu w bazie psuje kolory w UI.

---

## 2. Architektura

| Problem | Gdzie | Skutek |
|---|---|---|
| Brak warstwy danych: każdy ekran sam woła `supabase.from(...)` | wszystkie ekrany | Duplikacja (np. pobieranie kwater w 4 miejscach), brak cache, brak spójnej obsługi błędów, trudno testować. |
| `supabase.auth.getSession()` przed każdym zapytaniem | wszędzie | Szum. Sesja powinna być w kontekście/store. |
| Pełny refetch na każdym wejściu w zakładkę (`useFocusEffect`) | index, tasks, reports | Spinner na cały ekran przy każdym przełączeniu zakładki. Terminarz za każdym razem **pyta o uprawnienia GPS i woła API pogody**. |
| Brak trybu offline | całość | W sadzie zasięg bywa słaby. Zapis zabiegu bez sieci po prostu się nie uda. To kluczowy przypadek użycia. |
| Dwa ekrany profilu na tej samej ścieżce `/profile` | `app/profile.tsx` vs `app/(tabs)/profile.tsx` | Konflikt tras w Expo Router. Avatar na dashboardzie (`index.tsx:113`) prowadzi do jednego z nich. Jeden zapisuje `latitude/longitude` z GPS, drugi tekstowe `location`, **którego nic nie czyta**. Pomieszane `owner_name` i `full_name`. |
| Pogoda z dwóch różnych źródeł lokalizacji | dashboard: lokalizacja z profilu, terminarz: GPS telefonu | Dwa ekrany mogą pokazywać różną pogodę. Napis „Lokalizacja: Twój Sad (GPS)” pojawia się nawet przy domyślnej Warszawie. |
| Logika domenowa wymieszana z JSX | `tasks.tsx` (565 linii), ocena okna pogodowego, grupowanie dat | Nie da się jej przetestować ani użyć ponownie. |
| Schemat poza repo, brak wygenerowanych typów (`supabase gen types`) | całość | `any` wszędzie. Literówka w nazwie kolumny wychodzi dopiero w runtime. |
| Import CSV parsowany ręcznie w komponencie | `(tabs)/profile.tsx:97-184` | Zob. 3. |
| Monorepo w połowie: root gita to folder nadrzędny, projekt w podfolderze, workspace dodaje „.” dwa razy | root | Zamieszanie przy narzędziach i CI. |

---

## 3. Logika domenowa i błędy

- **Okno opryskowe** (`tasks.tsx:211-231`) patrzy tylko na *bieżący* wiatr i dzienną szansę opadów. Pomija godzinową prognozę, temperaturę (wiele środków ma progi temperatur), wilgotność/deszcz po zabiegu (czas do zmycia) i porę dnia (pszczoły, wieczór). Próg 12 km/h jest ustawiony „na oko”; w Polsce ustawowy limit to około 4 m/s ≈ 14,4 km/h (do weryfikacji). Etykieta „0% opadów” przy `isIdeal` jest wpisana na sztywno, nawet gdy szansa wynosi 25%.
- **Import CSV:**
  - `split(',')` psuje się na **przecinku dziesiętnym** (polski Excel eksportuje `0,36` i separator `;`) i na polach w cudzysłowach,
  - brak walidacji daty,
  - środek dopasowywany po dokładnej nazwie,
  - brak podglądu przed importem i brak informacji, które wiersze odrzucono i dlaczego,
  - `'*/*'` w typach plików.
- **Daty i strefy czasowe:**
  - `treatment_date` zapisywane jako `toISOString()` (UTC), a w raporcie obcinane `split('T')[0]`, więc zabieg zrobiony po północy czasu lokalnego może dostać datę z dnia wcześniej,
  - `new Date('yyyy-MM-dd')` w date pickerze (`tasks.tsx:521`) parsuje jako UTC,
  - `getPolishShortDay` ma ten sam problem.
- **Zadania automatyczne nie dają się odhaczyć** (`tasks.tsx:147`). Wiszą w „Zaległych”, dopóki widok w bazie ich nie ukryje.
- **Dodanie zabiegu bez środka:** jeśli `chemicals` jest puste, `selectedChemical.id` rzuci wyjątek (`add-treatment.tsx:78`). Wartości domyślne `0.36` i `900` są magiczne.
- **HTML w PDF bez escapowania** (`reports.tsx:59-68`). Wpisany przez użytkownika `purpose` trafia do HTML jako surowy tekst.
- **Rejestracja** wylogowuje użytkownika zaraz po założeniu konta (`register.tsx:44`), co jest niepotrzebnym tarciem. Nie ma resetu hasła, a link „Zapomniałeś hasła?” jest martwy.
- **Brak walidacji formularzy:**
  - `area_ha` i `planted_year` przez `parseFloat`/`parseInt` bez sprawdzenia NaN i zakresu (`add-sector.tsx:63-64`),
  - gatunki owoców wpisane na sztywno w kodzie (`add-sector.tsx:8`), choć odmiany są w bazie,
  - brak edycji kwatery.
- **Atrapy w UI:** „Język: Polski”, „Powiadomienia: Włączone” (`app/profile.tsx:189-201`), domyślna nazwa sadu „Valley View Orchard” (`index.tsx:11`), napis „Oficjalna ewidencja PIORiN” (to nie jest oficjalny dokument PIORiN, sformułowanie może wprowadzać w błąd).

---

## 4. UI / UX

- **Kolory na sztywno** (`#C5A07E`, `#0B1F17`, `#122D24`, `#0B1A14`, …) w setkach miejsc, mimo że część tokenów jest w `tailwind.config.js`. Te same odcienie występują pod różnymi hexami.
- **Brak biblioteki komponentów.** Przycisk, karta, pole formularza, bottom sheet i chip są kopiowane w każdym pliku z drobnymi różnicami (np. tekst `text-primary` na złotym przycisku w jednym miejscu, `text-[#0B1F17]` w innym).
- **Dostępność:** brak `accessibilityLabel` na przyciskach-ikonach, mały tekst (`text-[10px]`), niski kontrast `#6D6A5E` na ciemnym tle, pola bez powiązanych etykiet. Do tego ludzie w terenie, w rękawicach i w słońcu, potrzebują **dużych celów dotykowych i wysokiego kontrastu**.
- Stepper dawki co 0,01 kg wymaga dziesiątek kliknięć. Lepsze jest pole liczbowe z klawiaturą numeryczną.
- `ThemeProvider` przełącza jasny i ciemny motyw, a cała aplikacja jest na sztywno ciemna. `app.json` ma `userInterfaceStyle: automatic`.
- Spinner na cały ekran zamiast skeletonów i stanu z cache.
- Brak pustych stanów z instrukcją „co dalej”, poza ekranem kwater.

---

## 5. Jakość kodu i narzędzia

- `any` praktycznie wszędzie (`useState<any[]>`, `session: any`, propsy tab bara).
- Pozostałości szablonu Expo: `app/modal.tsx`, `components/{Themed,EditScreenInfo,StyledText,ExternalLink,useClientOnlyValue*,useColorScheme*}`, `constants/Colors.ts`, font SpaceMono, wpis `two` w ikonach. `tsc` zgłasza błąd w `ExternalLink.tsx`.
- Dwie biblioteki ikon (`lucide-react-native` i `@expo/vector-icons`), przy czym druga nie jest zadeklarowana w `package.json`.
- Brak ESLint, Prettier, testów, CI i monitoringu błędów (Sentry). Błędy idą tylko do `console.log` / `console.error`.
- Historia gita: 3 commity, w tym „small changes” na ~2700 linii. Duże zmiany leżą niezacommitowane na `main`.
- Brak `ios.bundleIdentifier` w `app.json`.

---

## 6. Co jest dobre i warto zabrać do v1

- **Wybór produktu.** Ewidencja zabiegów pod kontrolę to realny, płatny problem, a nie „kolejna apka pogodowa”.
- **Koncepcja statusu kwatery** (karencja / gotowe do zbioru) i szybkie „+ zabieg” z karty kwatery.
- **Okno opryskowe** jako kontekst przy zadaniu na dziś.
- **Import historii z CSV**, który obniża próg wejścia.
- **Spójny wizualny kierunek** (ciemna zieleń + złoto, duże zaokrąglenia) i polski, rzeczowy język UI.
- **Stack** (Expo + Expo Router + Supabase + NativeWind) jest dobry do tego projektu. Nie trzeba go zmieniać, tylko używać go z dyscypliną.

---

# Wizja v1

## 7. Cel i zakres v1

**Jedno zdanie:** *eSadownik v1 to najszybszy sposób, żeby sadownik w terenie, także bez zasięgu, zapisał zabieg i miał zawsze aktualną ewidencję gotową do kontroli, wiedząc, które kwatery są w karencji.*

### W zakresie v1 (must-have)
1. **Konto i gospodarstwo:** rejestracja (bez wymuszonego wylogowania), reset hasła, profil gospodarstwa z lokalizacją wybraną na mapie lub z GPS (jedno źródło prawdy).
2. **Kwatery:** CRUD z archiwizacją; gatunek i odmiana ze słownika; powierzchnia; rok nasadzenia; opcjonalnie obrys/punkt na mapie (pod przyszłą mapę).
3. **Rejestr zabiegów (rdzeń):**
   - data i godzina (domyślnie teraz, z możliwością wpisania wstecz),
   - jedna lub wiele kwater naraz, z powierzchnią faktycznie opryskaną,
   - **mieszanina: 1..n środków**, każdy z dawką na ha i jednostką ze słownika (kg/ha, L/ha),
   - ilość cieczy na ha; kalkulator „ile wlać do zbiornika” liczony z pojemności opryskiwacza,
   - cel/agrofag, opcjonalnie faza BBCH, warunki pogodowe zapisane automatycznie, osoba wykonująca,
   - lista zabiegów z filtrami, edycja i korekta z historią zmian,
   - **automatyczny koniec karencji** liczony z danych środka (dni karencji dla danej uprawy).
4. **Słownik środków ochrony roślin:** import z oficjalnego rejestru MRiRW (nazwa, substancje czynne, uprawy, dawki, karencja, okres prewencji dla pszczół). To duża wartość dodana i fundament pod walidację „dawka powyżej etykiety”.
5. **Dashboard:** pogoda (godzinowa), okno opryskowe na najbliższe 24-48 h, kwatery ze statusem (karencja do X / OK do zbioru).
6. **Raport:** PDF i CSV za wybrany sezon / zakres dat / kwatery, z kompletem wymaganych pól, z danymi gospodarstwa w nagłówku.
7. **Offline-first:** zapis zabiegu i przegląd danych bez sieci, synchronizacja po powrocie zasięgu.
8. **Import CSV:** z podglądem, mapowaniem kolumn, obsługą `;` i przecinka dziesiętnego, raportem błędów per wiersz.

### Poza v1 (świadomie odłożone)
- Terminarz z automatycznymi zadaniami. Logika „co i kiedy robić” jest trudna i łatwo dać złą radę. W v1 wystarczą proste przypomnienia ręczne i ewentualnie notyfikacja „koniec karencji”.
- Mapa sadu, wielu użytkowników w gospodarstwie (pracownicy), magazyn środków, nawożenie, zbiory/ekonomika, modele chorobowe (np. RIMpro/parch), wersja webowa.
- Projektuj model danych tak, żeby te rzeczy dało się dodać bez migracji „od zera” (np. `farm_id` zamiast `user_id` od początku).

---

## 8. Architektura v1

```
┌──────────────────────── Aplikacja (Expo, TS strict) ─────────────────────────┐
│  app/ (Expo Router: tylko ekrany i layouty, cienkie)                         │
│     │                                                                         │
│  features/<domena>/  ← hooks (useSectors, useCreateTreatment), komponenty,    │
│     │                  schematy zod, logika czysta (dose.ts, preharvest.ts)   │
│  shared/ui           ← design system: Button, Card, Field, Sheet, Chip, …    │
│  shared/lib          ← supabase client, date utils (strefa Europe/Warsaw)     │
│     │                                                                         │
│  Lokalna baza SQLite ◄──── sync ────► Supabase Postgres                      │
│  (PowerSync lub analogiczny)            (RLS, migracje, funkcje, widoki)      │
└───────────────────────────────────────────────┬──────────────────────────────┘
                                                │
                     Supabase Edge Functions:   ├─ weather (proxy + cache, Open-Meteo)
                                                ├─ reports (PDF/CSV po stronie serwera, opcjonalnie)
                                                └─ cron: import rejestru ŚOR z MRiRW
```

### Kluczowe decyzje (z rekomendacją)

| Decyzja | Rekomendacja | Dlaczego |
|---|---|---|
| Offline | **Local-first: SQLite na urządzeniu + PowerSync ↔ Supabase.** Alternatywa, jeśli to za dużo na start: TanStack Query z persystencją + kolejka mutacji. | Zapis zabiegu w sadzie bez zasięgu to podstawowy przypadek użycia. Dodanie offline po fakcie to przepisywanie warstwy danych, więc decyzja musi zapaść na początku. |
| Stan serwera | Przy PowerSync: zapytania reaktywne do lokalnej bazy. Bez PowerSync: TanStack Query. | Cache, brak spinnerów przy przełączaniu zakładek, invalidacja po mutacji. |
| Schemat | **Supabase CLI: migracje SQL w repo**, seed słowników, `supabase gen types` → typy TS. | Schemat, RLS i logika karencji wersjonowane, review-owalne i odtwarzalne lokalnie. |
| Logika domenowa | Czyste funkcje TS w `features/*/domain` z testami jednostkowymi. Bazy używać do autoryzacji i integralności, nie do reguł UI. | Obliczenia dawek, karencji i okna pogodowego muszą być testowalne i działać offline. |
| Formularze | `react-hook-form` + `zod` (te same schematy do walidacji importu CSV). | Jedna definicja reguł, sensowne komunikaty błędów. |
| Pogoda | Edge Function proxy do **Open-Meteo** (bez klucza, prognoza godzinowa, dane dla PL dobrej jakości) z cache 30-60 min. | Brak sekretów w aplikacji, jedno źródło, mniej requestów. |
| Daty | Zapisywać `timestamptz`, wyświetlać i grupować w `Europe/Warsaw`, „dzień zabiegu” jako osobne pole `date`. | Koniec z przesunięciem dnia po północy. |
| Stylowanie | Zostać przy NativeWind, ale **wszystkie kolory jako tokeny semantyczne** (`bg-surface`, `text-on-accent`, …) i komponenty w `shared/ui`. Zero hexów w ekranach. | Spójność, łatwa zmiana motywu, kontrast. |
| Ikony | Tylko `lucide-react-native`. | Jedna biblioteka. |
| Jakość | ESLint (expo config) + Prettier + `tsc --noEmit` + Jest/RNTL w CI (GitHub Actions); Maestro do 2-3 ścieżek E2E (zapisz zabieg, wygeneruj raport); Sentry. | Minimum, żeby refaktor nie był strachem. |
| Build / release | EAS Build + EAS Update (OTA) z kanałami `preview` / `production`. | Szybkie poprawki bez sklepu. |

### Model danych v1 (szkic)

```sql
farms            (id, name, owner_id, location geography(point), timezone, created_at)
farm_members     (farm_id, user_id, role)            -- od razu, nawet jeśli v1 ma 1 członka
profiles         (id = auth.users.id, full_name)
crops            (id, species, variety)              -- słownik (dawne fruit_catalog)
sectors          (id, farm_id, name, crop_id, area_ha numeric, planted_year, archived_at)
products         (id, name, registration_no, form, unit, active_substances jsonb, source, updated_at)
product_uses     (product_id, species, max_dose, dose_unit, preharvest_days, max_applications, ...)
treatments       (id, farm_id, performed_at timestamptz, performed_on date, operator, purpose,
                  bbch, water_l_per_ha, weather jsonb, notes, created_by, deleted_at)
treatment_sectors(treatment_id, sector_id, treated_area_ha)
treatment_products(treatment_id, product_id, dose numeric, dose_unit)
treatment_audit  (treatment_id, changed_by, changed_at, diff jsonb)
reminders        (id, farm_id, sector_id?, title, due_on date, done_at)
-- widok/funkcja: sector_status(sector_id) → preharvest_until, last_treatment
```

RLS: wszystko przez `farm_id ∈ (select farm_id from farm_members where user_id = auth.uid())`. Polityki w migracjach z testami (`supabase test db` / pgTAP).

### Struktura katalogów v1

```
apps/mobile/                     (albo płasko; ważne, żeby root gita = root projektu)
├── app/                         ekrany Expo Router (cienkie)
│   ├── (auth)/login, register, reset-password
│   ├── (app)/(tabs)/index, treatments, sectors, reports, settings
│   └── (app)/treatment/new, treatment/[id], sector/[id] ...
├── src/
│   ├── features/
│   │   ├── auth/  sectors/  treatments/  products/  weather/  reports/  import/
│   │   │   ├── api.ts         (zapytania / mutacje)
│   │   │   ├── hooks.ts
│   │   │   ├── schema.ts      (zod)
│   │   │   ├── domain/*.ts    (czysta logika + *.test.ts)
│   │   │   └── components/
│   ├── shared/ui/             design system
│   ├── shared/lib/            supabase, db, dates, format
│   └── types/database.ts      wygenerowane
supabase/
├── migrations/  seed.sql  functions/weather  functions/import-products  tests/
```

---

## 9. Roadmapa

| Etap | Zawartość | Kryterium „gotowe” |
|---|---|---|
| **0. Porządki i decyzje** (przed kodem) | Zrotować klucz WeatherAPI, zrzucić obecny schemat (`supabase db pull`) jako referencję, potwierdzić z przepisami listę pól ewidencji, zdecydować o offline (PowerSync czy nie), nowe repo albo czysty branch. | Spisane decyzje i wymagane pola raportu. |
| **1. Fundament** | Expo + TS strict + lint/prettier/CI, design tokens i 6-8 komponentów UI, Supabase lokalnie z migracjami, auth (z resetem hasła), farms + RLS + testy polityk. | Logowanie działa, CI zielone, typy generowane. |
| **2. Rdzeń: kwatery i zabiegi** | Słownik upraw, CRUD kwater, słownik środków (najpierw seed ręczny), formularz zabiegu z mieszaniną i dawką/ha, lista i edycja z audytem, karencja liczona i testowana. Offline. | Zapis zabiegu w trybie samolotowym, który synchronizuje się po włączeniu sieci. |
| **3. Dashboard i pogoda** | Edge Function pogody, okno opryskowe godzinowe (testowana funkcja), statusy kwater. | Ten sam wynik pogody wszędzie, brak klucza w aplikacji. |
| **4. Raporty i import** | PDF + CSV za sezon/zakres, import CSV z podglądem i mapowaniem. | Raport zawiera wszystkie wymagane pola; import „brudnego” polskiego CSV z Excela przechodzi. |
| **5. Beta** | Import rejestru MRiRW, Sentry, EAS Update, 3-5 znajomych sadowników na TestFlight / internal testing. | Realne dane z jednego sezonu bez ręcznych poprawek w bazie. |

---

## 10. Otwarte pytania do rozstrzygnięcia

1. **Dla kogo:** sam właściciel czy właściciel + pracownicy (wpływa na role i na pole „wykonujący zabieg”)?
2. **Offline:** czy to wymóg twardy (rekomenduję tak) i czy akceptujesz PowerSync (płatny powyżej darmowego progu) albo self-hosting?
3. **Słownik środków:** skąd i jak często aktualizowany (rejestr MRiRW, plik, scraping), i kto odpowiada za poprawność danych o karencji?
4. **Model biznesowy:** darmowe vs płatne funkcje (np. raporty i import płatne). Wpływa na to, co jest w v1.
5. **Platformy:** Android-first (większość sadowników)? iOS równolegle? Web dla doradców?
6. **Zadania automatyczne:** co dokładnie generował widok `automatic_tasks`? Warto to wyciągnąć z bazy i ocenić, czy ta logika jest warta przeniesienia.
