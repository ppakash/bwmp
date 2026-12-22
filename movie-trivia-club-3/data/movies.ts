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
  { id: "00000000-0000-4000-8000-000000000011", title: "Sholay", releaseYear: 1975, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000012", title: "Mughal-e-Azam", releaseYear: 1960, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000013", title: "Mother India", releaseYear: 1957, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000014", title: "Deewaar", releaseYear: 1975, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000015", title: "Don", releaseYear: 1978, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000016", title: "Qayamat Se Qayamat Tak", releaseYear: 1988, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000017", title: "Maine Pyar Kiya", releaseYear: 1989, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000018", title: "Hum Aapke Hain Koun..!", releaseYear: 1994, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000019", title: "Dil To Pagal Hai", releaseYear: 1997, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000020", title: "Kuch Kuch Hota Hai", releaseYear: 1998, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000021", title: "Kabhi Khushi Kabhie Gham...", releaseYear: 2001, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000022", title: "Kal Ho Naa Ho", releaseYear: 2003, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000023", title: "Rang De Basanti", releaseYear: 2006, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000024", title: "Chak De! India", releaseYear: 2007, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000025", title: "3 Idiots", releaseYear: 2009, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000026", title: "Dangal", releaseYear: 2016, originalLanguage: "Hindi", industry: "Bollywood" },
  { id: "00000000-0000-4000-8000-000000000027", title: "The Godfather", releaseYear: 1972, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000028", title: "Jaws", releaseYear: 1975, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000029", title: "Star Wars", releaseYear: 1977, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000030", title: "E.T. the Extra-Terrestrial", releaseYear: 1982, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000031", title: "Back to the Future", releaseYear: 1985, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000032", title: "The Shawshank Redemption", releaseYear: 1994, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000033", title: "Pulp Fiction", releaseYear: 1994, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000034", title: "Forrest Gump", releaseYear: 1994, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000035", title: "The Lion King", releaseYear: 1994, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000036", title: "Toy Story", releaseYear: 1995, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000037", title: "Fight Club", releaseYear: 1999, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000038", title: "Gladiator", releaseYear: 2000, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000039", title: "The Dark Knight", releaseYear: 2008, originalLanguage: "English", industry: "Hollywood" },
  { id: "00000000-0000-4000-8000-000000000040", title: "Inception", releaseYear: 2010, originalLanguage: "English", industry: "Hollywood" },
];
