/** Small local catalogue for UI development only. Production autocomplete reads Supabase. */
export type Movie = {
  id: string;
  title: string;
  releaseYear: number;
  originalLanguage: string;
  industry: "Bollywood" | "Hollywood";
};

export const movieCatalogue: Movie[] = [
  { id: "00000000-0000-4000-8000-000000000001", title: "Dilwale Dulhania Le Jayenge", releaseYear: 1995, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000002", title: "Dabangg", releaseYear: 2010, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000003", title: "Taare Zameen Par", releaseYear: 2007, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000004", title: "Hera Pheri", releaseYear: 2000, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000005", title: "Andhadhun", releaseYear: 2018, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000006", title: "Veer-Zaara", releaseYear: 2004, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000007", title: "The Matrix", releaseYear: 1999, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000008", title: "Jurassic Park", releaseYear: 1993, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000009", title: "Harry Potter and the Philosopher's Stone", releaseYear: 2001, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000010", title: "Home Alone", releaseYear: 1990, originalLanguage: "English", industry: "Hollywood" },
];
