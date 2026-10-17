# eSadownik

Mobilna aplikacja dla sadowników (Expo / React Native + Supabase). Główny cel: **cyfrowa ewidencja zabiegów ochrony roślin** zgodna z wymogami PIORiN, plus pogoda, terminarz prac i zarządzanie kwaterami sadu.

> Stan opisany na dzień 2026-10-04. Ostatni commit: `78044ad` (2026-05-21). Na `main` leżą też niezacommitowane zmiany w `app.json`, `eas.json`, `app/(tabs)/profile.tsx` i `app/add-treatment.tsx`.
>
> Pełny review projektu, lista wad i propozycja wersji v1: **[docs/REVIEW-V1.md](docs/REVIEW-V1.md)**.

---

## 1. Zamysł produktu

Sadownik w Polsce musi prowadzić ewidencję zabiegów środkami ochrony roślin (i trzymać ją przez 3 lata na wypadek kontroli PIORiN). Zwykle robi to w zeszycie albo w Excelu. eSadownik ma to zastąpić i przy okazji pomagać w pracy:

1. **Sad = zbiór kwater.** Kwatera ma gatunek, odmianę, powierzchnię i rok nasadzenia.
2. **Zabieg = wpis do rejestru.** Do kwatery przypisujesz środek, dawkę, ilość wody i cel (agrofag). Z tego wynika status kwatery (np. „Karencja”, „Gotowe do zbioru”).
3. **Raport PDF** z rejestru zabiegów, gotowy do pokazania przy kontroli.
4. **Pogoda i okno opryskowe.** Prognoza dla sadu plus ocena, czy dziś warunki pozwalają pryskać (wiatr, opady).
5. **Terminarz.** Zadania automatyczne (generowane po stronie bazy) i ręczne zadania użytkownika.
6. **Import historii** zabiegów z CSV, żeby przenieść poprzedni sezon.

UI jest w całości po polsku, w ciemnej „sadowniczej” stylistyce (ciemna zieleń + złoto).

---

## 2. Co jest zrobione (stan funkcjonalny)

| Obszar | Ekran / plik | Status | Uwagi |
|---|---|---|---|
| Rejestracja | `app/register.tsx` | ✅ działa | Email + hasło + imię (do `user_metadata.full_name`). Po rejestracji wymusza wylogowanie i ręczne logowanie. |
| Logowanie | `app/login.tsx` | ✅ działa | Email + hasło. Link „Zapomniałeś hasła?” **nic nie robi**. |
| Ochrona tras (auth guard) | `app/_layout.tsx` | ✅ działa | Brak sesji → `/login`; zalogowany na ekranie auth → `/(tabs)`. |
| Dashboard „Start” | `app/(tabs)/index.tsx` | ✅ działa | Powitanie, nazwa sadu, karta pogody (bieżąca + 3 dni, WeatherAPI), lista kwater ze statusem i ostatnim zabiegiem, szybkie „+” do dodania zabiegu. |
| Dodanie kwatery | `app/add-sector.tsx` | ✅ działa | Gatunek: Jabłka/Gruszki/Śliwki (lista na sztywno). Odmiany z tabeli `fruit_catalog`. |
| Lista i usuwanie kwater | `app/manage-sectors.tsx` | ✅ działa | Brak edycji kwatery. |
| Dodanie zabiegu | `app/add-treatment.tsx` | ✅ działa | Wybór kwatery i środka, cel/agrofag, „kalkulator dawkowania” (stepper produktu co 0,01 kg i wody co 50 L, stężenie %). Data zabiegu to zawsze „teraz”. |
| Terminarz | `app/(tabs)/tasks.tsx` | ✅ działa | Zadania automatyczne i ręczne, filtr Aktywne/Zrobione, filtr po kwaterze, grupowanie (Zaległe/Dziś/Jutro/W tym tygodniu/Później), dodawanie zadania ręcznego, odhaczanie (tylko ręcznych). Baner okna opryskowego dla zadań na dziś. |
| Raporty | `app/(tabs)/reports.tsx` | ✅ działa | Generuje PDF „Ewidencja Zabiegów Ochrony Roślin” (`expo-print`) i otwiera menu udostępniania. Sezon „2026” wpisany na sztywno. |
| Profil (zakładka) | `app/(tabs)/profile.tsx` | ✅ działa | Edycja imienia, nazwy sadu i tekstowej „lokalizacji”, wylogowanie, import CSV. |
| Profil (ekran stosu) | `app/profile.tsx` | ⚠️ duplikat | Drugi, starszy ekran profilu: nazwa gospodarstwa, ustawienie lokalizacji z GPS (`latitude`/`longitude`), atrapy ustawień (język, powiadomienia). Ta sama ścieżka `/profile` co zakładka (konflikt tras). |
| Import CSV | w `app/(tabs)/profile.tsx` | ⚠️ beta | Kolumny: `Data, Kwatera, Środek, Ilość produktu, Ilość wody, Cel`. Kwatera i środek dopasowywane po nazwie. |
| Mapa | — | ❌ brak | Jest ikona w `ICONS`, ale nie ma ekranu. |
| Edycja/usuwanie zabiegu, lista zabiegów | — | ❌ brak | Zabiegi widać tylko w PDF. |
| Reset hasła, powiadomienia, tryb offline, testy | — | ❌ brak | |

### Nawigacja

```
Stack (app/_layout.tsx)
├── login, register                    (bez sesji)
├── (tabs)                             (własny dolny pasek, CustomBottomMenu)
│   ├── index     „Start”
│   ├── tasks     „Terminarz”
│   ├── profile   „Profil”
│   └── reports   „Raporty”
├── profile          (stary ekran, konflikt z (tabs)/profile)
├── manage-sectors
├── add-sector
├── add-treatment    (presentation: modal, param ?sectorId=)
└── modal            (pozostałość szablonu Expo)
```

---

## 3. Stos technologiczny

| Warstwa | Technologia | Wersja |
|---|---|---|
| Framework | Expo (managed) + Expo Router (routing plikowy, `typedRoutes`) | SDK 55, router ~55 |
| Runtime | React Native / React | 0.83.2 / 19.2.0 |
| Język | TypeScript (`strict: true`, ale prawie wszędzie `any`) | ~5.9 |
| Stylowanie | NativeWind 4 (Tailwind 3 w RN), tokeny w `tailwind.config.js` | 4.2.3 |
| Ikony | `lucide-react-native` + `@expo/vector-icons` (ta druga niezadeklarowana w `package.json`, działa przez zależność przechodnią) | |
| Daty | `date-fns` 4 (+ locale `pl`) | |
| Backend / BaaS | Supabase: Auth + Postgres (PostgREST) przez `@supabase/supabase-js` | ^2.100 |
| Sesja | `AsyncStorage` (persistSession, autoRefreshToken) | |
| Pogoda | WeatherAPI.com (`forecast.json`, `lang=pl`), klucz wpisany w kodzie | |
| Lokalizacja | `expo-location` | |
| PDF / udostępnianie | `expo-print` + `expo-sharing` | |
| Import plików | `expo-document-picker` + `expo-file-system/legacy` | |
| Build | EAS (`eas.json`: development / preview APK / production), Android package `com.artur_3819.eSadownik` | |

Nie ma: ESLint, Prettier, testów, CI, Sentry ani biblioteki do zarządzania stanem i cache (każdy ekran sam woła Supabase).

---

## 4. Dane: gdzie i jak są trzymane

**Wszystkie dane biznesowe są w Supabase (Postgres w chmurze).** Lokalnie, w AsyncStorage, trzymana jest tylko sesja auth. Bez internetu aplikacja nie działa.

> ⚠️ **Schemat bazy nie jest w repo.** Nie ma folderu `supabase/`, migracji ani polityk RLS. Poniższy model jest **odtworzony z zapytań w kodzie**. Rzeczywisty schemat, widoki i RLS trzeba wyeksportować z panelu Supabase (`supabase db pull`).

### Tabele (z kodu)

| Tabela | Kolumny używane w kodzie | Kto pisze |
|---|---|---|
| `auth.users` | `id`, `email`, `user_metadata.full_name` | Supabase Auth |
| `profiles` | `id` (= user id), `full_name`, `owner_name`(?), `farm_name`, `location` (tekst), `latitude`, `longitude` | aplikacja (`update` / `upsert`) |
| `sectors` | `id`, `user_id`, `name`, `fruit_type`, `variety`, `area_ha`, `planted_year` | aplikacja |
| `treatments` | `id`, `user_id`, `sector_id`→sectors, `chemical_id`→chemicals, `dosage_product`, `dosage_water`, `concentration`, `purpose`, `treatment_date` | aplikacja + import CSV |
| `chemicals` | `id`, `name` (słownik globalny, bez filtra po userze) | ręcznie w panelu |
| `fruit_catalog` | `fruit_type`, `variety_name` | ręcznie w panelu |
| `user_tasks` | `id`, `user_id`, `sector_id`, `title`, `due_date`, `is_completed` | aplikacja |

### Widoki / logika po stronie bazy (z kodu; definicji nie ma w repo)

| Obiekt | Kolumny | Rola |
|---|---|---|
| `dashboard_sectors` | `sectors.*` + `status_text` (np. „Karencja…”, „Gotowe do zbioru”), `last_treatment_date`, `last_chemical_name` | Status kwatery liczony w bazie (najpewniej z ostatniego zabiegu i karencji środka). |
| `automatic_tasks` | `id`, `user_id`, `sector_id`, `sector_name`, `title`, `why_reason`, `info_source`, `due_date`, `is_completed` | Zadania generowane automatycznie. Tylko do odczytu, nie da się ich odhaczyć. |

### Dane zewnętrzne

- **Pogoda:** WeatherAPI. Dashboard bierze współrzędne z `profiles.latitude/longitude`, a Terminarz z bieżącego GPS telefonu. Domyślnie Warszawa (52.2297, 21.0122).
- **Obraz w Raportach:** zdjęcie z Unsplash ładowane z sieci.

---

## 5. Struktura repo

```
eSadownik/                     ← root repozytorium git
├── README.md                  ← ten plik
├── docs/REVIEW-V1.md          ← review + wizja v1
├── eSadownik.code-workspace   ← (folder „.” dodany dwa razy)
└── eSadownik/                 ← właściwy projekt Expo
    ├── app/                   ← ekrany (Expo Router)
    │   ├── (tabs)/            ← index, tasks, profile, reports + _layout (custom tab bar)
    │   ├── _layout.tsx        ← root stack + auth guard
    │   ├── login.tsx, register.tsx
    │   ├── add-sector.tsx, manage-sectors.tsx, add-treatment.tsx
    │   ├── profile.tsx        ← stary duplikat profilu
    │   └── modal.tsx, +html.tsx, +not-found.tsx   ← szablon Expo
    ├── components/            ← AuthInput + pozostałości szablonu (Themed, EditScreenInfo, …)
    ├── constants/Colors.ts    ← szablon, nieużywane
    ├── lib/supabase.ts        ← klient Supabase
    ├── assets/
    ├── app.json, eas.json, tailwind.config.js, babel/metro config
    └── .env                   ← EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY (⚠️ commitowany do gita)
```

---

## 6. Uruchomienie

```bash
cd eSadownik
npm install
# .env (już istnieje w repo):
#   EXPO_PUBLIC_SUPABASE_URL=...
#   EXPO_PUBLIC_SUPABASE_ANON_KEY=...
npx expo start            # Expo Go / dev client
# build:
eas build -p android --profile preview   # APK do testów
```

`npx tsc --noEmit` zgłasza 1 błąd, w pliku szablonu `components/ExternalLink.tsx`.
