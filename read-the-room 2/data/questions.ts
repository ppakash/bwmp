export type TriviaQuestion = {
  id: string;
  category: string;
  industry: "Bollywood" | "Hollywood";
  decade: string;
  movie: string;
  plot: string;
  options: string[];
  answer: string;
  difficulty: "Easy" | "Medium" | "Hard";
  stars: string[];
};

// Starter examples only. Expand and editorially review the bank before launch.
export const questions: TriviaQuestion[] = [
  { id: "q001", category: "Romance", industry: "Bollywood", decade: "1990s", movie: "Dilwale Dulhania Le Jayenge", plot: "A young man turns a European holiday into a very long family approval process.", options: ["Kuch Kuch Hota Hai", "Dilwale Dulhania Le Jayenge", "Pardes", "Yes Boss"], answer: "Dilwale Dulhania Le Jayenge", difficulty: "Easy", stars: ["Shah Rukh Khan", "Kajol"] },
  { id: "q002", category: "Action", industry: "Bollywood", decade: "2010s", movie: "Dabangg", plot: "A police officer treats law enforcement like a family business, with sunglasses doing half the work.", options: ["Singham", "Wanted", "Dabangg", "Rowdy Rathore"], answer: "Dabangg", difficulty: "Easy", stars: ["Salman Khan"] },
  { id: "q003", category: "Drama", industry: "Bollywood", decade: "2000s", movie: "Taare Zameen Par", plot: "An art teacher discovers that the real problem with a child was never the child.", options: ["Black", "Taare Zameen Par", "Bum Bum Bole", "Stanley Ka Dabba"], answer: "Taare Zameen Par", difficulty: "Medium", stars: ["Aamir Khan", "Darsheel Safary"] },
  { id: "q004", category: "Comedy", industry: "Bollywood", decade: "2000s", movie: "Hera Pheri", plot: "Three adults discover that one wrong phone call can become a full-time career.", options: ["Hungama", "Welcome", "Hera Pheri", "Dhamaal"], answer: "Hera Pheri", difficulty: "Easy", stars: ["Akshay Kumar", "Suniel Shetty", "Paresh Rawal"] },
  { id: "q005", category: "Sci-Fi", industry: "Hollywood", decade: "1990s", movie: "The Matrix", plot: "A man learns that his commute, his office and possibly reality itself are all part of a software problem.", options: ["Dark City", "The Matrix", "Total Recall", "The Thirteenth Floor"], answer: "The Matrix", difficulty: "Easy", stars: ["Keanu Reeves"] },
  { id: "q006", category: "Adventure", industry: "Hollywood", decade: "1990s", movie: "Jurassic Park", plot: "A billionaire opens a wildlife attraction where the animals have not agreed to the terms and conditions.", options: ["King Kong", "Jumanji", "Jurassic Park", "The Lost World"], answer: "Jurassic Park", difficulty: "Easy", stars: ["Sam Neill", "Laura Dern"] },
  { id: "q007", category: "Thriller", industry: "Bollywood", decade: "2000s", movie: "Andhadhun", plot: "A musician's professional commitment to pretending not to see things becomes unusually difficult to maintain.", options: ["Johnny Gaddaar", "Kahaani", "Andhadhun", "Badla"], answer: "Andhadhun", difficulty: "Hard", stars: ["Ayushmann Khurrana", "Tabu"] },
  { id: "q008", category: "Fantasy", industry: "Hollywood", decade: "2000s", movie: "Harry Potter and the Philosopher's Stone", plot: "An underage orphan receives a school invitation and immediately finds out the school has a serious safety problem.", options: ["The Spiderwick Chronicles", "Harry Potter and the Philosopher's Stone", "The Golden Compass", "The Chronicles of Narnia"], answer: "Harry Potter and the Philosopher's Stone", difficulty: "Easy", stars: ["Daniel Radcliffe"] },
  { id: "q009", category: "Romance", industry: "Bollywood", decade: "2000s", movie: "Veer-Zaara", plot: "A man spends decades proving that a very long-distance relationship can outlast several governments.", options: ["Veer-Zaara", "Fanaa", "Kal Ho Naa Ho", "Main Hoon Na"], answer: "Veer-Zaara", difficulty: "Medium", stars: ["Shah Rukh Khan", "Preity Zinta"] },
  { id: "q010", category: "Comedy", industry: "Hollywood", decade: "1990s", movie: "Home Alone", plot: "A child gets the house to himself and responds to a home security issue with elaborate engineering.", options: ["Dennis the Menace", "Problem Child", "Home Alone", "Richie Rich"], answer: "Home Alone", difficulty: "Easy", stars: ["Macaulay Culkin"] },
];

export const categories = ["All", "Bollywood", "Hollywood", "Romance", "Comedy", "Action", "Thriller", "Drama", "Adventure", "Fantasy", "Sci-Fi"];
