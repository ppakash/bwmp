import { movieCatalogue } from "@/data/movies";

export type TriviaQuestion = {
  id: string;
  category: string;
  industry: "Bollywood" | "Hollywood";
  decade: string;
  movieId: string;
  movieTitle?: string;
  plot: string;
  difficulty: "Easy" | "Medium" | "Hard";
};

// Illustrative local questions. Each question points to a canonical movie record by ID.
export const questions: TriviaQuestion[] = [
  { id: "q001", movieId: "00000000-0000-4000-8000-000000000001", category: "Romance", industry: "Bollywood", decade: "1990s", plot: "A young man turns a European holiday into a very long family approval process.", difficulty: "Easy" },
  { id: "q002", movieId: "00000000-0000-4000-8000-000000000002", category: "Action", industry: "Bollywood", decade: "2010s", plot: "A police officer treats law enforcement like a family business, with sunglasses doing half the work.", difficulty: "Easy" },
  { id: "q003", movieId: "00000000-0000-4000-8000-000000000003", category: "Drama", industry: "Bollywood", decade: "2000s", plot: "An art teacher discovers that the real problem with a child was never the child.", difficulty: "Medium" },
  { id: "q004", movieId: "00000000-0000-4000-8000-000000000004", category: "Comedy", industry: "Bollywood", decade: "2000s", plot: "Three adults discover that one wrong phone call can become a full-time career.", difficulty: "Easy" },
  { id: "q005", movieId: "00000000-0000-4000-8000-000000000007", category: "Sci-Fi", industry: "Hollywood", decade: "1990s", plot: "A man learns that his commute, his office and possibly reality itself are all part of a software problem.", difficulty: "Easy" },
  { id: "q006", movieId: "00000000-0000-4000-8000-000000000008", category: "Adventure", industry: "Hollywood", decade: "1990s", plot: "A billionaire opens a wildlife attraction where the animals have not agreed to the terms and conditions.", difficulty: "Easy" },
  { id: "q007", movieId: "00000000-0000-4000-8000-000000000005", category: "Thriller", industry: "Bollywood", decade: "2010s", plot: "A musician's professional commitment to pretending not to see things becomes unusually difficult to maintain.", difficulty: "Hard" },
  { id: "q008", movieId: "00000000-0000-4000-8000-000000000009", category: "Fantasy", industry: "Hollywood", decade: "2000s", plot: "An underage orphan receives a school invitation and immediately finds out the school has a serious safety problem.", difficulty: "Easy" },
  { id: "q009", movieId: "00000000-0000-4000-8000-000000000006", category: "Romance", industry: "Bollywood", decade: "2000s", plot: "A man spends decades proving that a very long-distance relationship can outlast several governments.", difficulty: "Medium" },
  { id: "q010", movieId: "00000000-0000-4000-8000-000000000010", category: "Comedy", industry: "Hollywood", decade: "1990s", plot: "A child gets the house to himself and responds to a home security issue with elaborate engineering.", difficulty: "Easy" },
];

export const categories = ["All Movies", "Bollywood", "Hollywood", "Romance", "Comedy", "Action", "Thriller", "Drama", "Adventure", "Fantasy", "Sci-Fi"];

export function getMovie(movieId: string) {
  return movieCatalogue.find((movie) => movie.id === movieId);
}
