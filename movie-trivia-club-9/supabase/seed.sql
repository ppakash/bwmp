-- Small, reviewed development seed only. This is NOT the full 20,000-title catalogue.
-- Run after 001_movie_trivia.sql. Every question references a movie master row.

insert into public.movies (id, source, source_id, canonical_title, release_year, original_language, industry, verification_status)
values
  ('00000000-0000-4000-8000-000000000001', 'manual', 'seed-ddlj', 'Dilwale Dulhania Le Jayenge', 1995, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000002', 'manual', 'seed-dabangg', 'Dabangg', 2010, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000003', 'manual', 'seed-taare-zameen-par', 'Taare Zameen Par', 2007, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000004', 'manual', 'seed-hera-pheri', 'Hera Pheri', 2000, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000005', 'manual', 'seed-andhadhun', 'Andhadhun', 2018, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000006', 'manual', 'seed-veer-zaara', 'Veer-Zaara', 2004, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000007', 'manual', 'seed-matrix', 'The Matrix', 1999, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000008', 'manual', 'seed-jurassic-park', 'Jurassic Park', 1993, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000009', 'manual', 'seed-harry-potter-1', 'Harry Potter and the Philosopher''s Stone', 2001, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000010', 'manual', 'seed-home-alone', 'Home Alone', 1990, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000011', 'manual', 'seed-sholay', 'Sholay', 1975, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000012', 'manual', 'seed-mughal-e-azam', 'Mughal-e-Azam', 1960, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000013', 'manual', 'seed-mother-india', 'Mother India', 1957, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000014', 'manual', 'seed-deewaar', 'Deewaar', 1975, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000015', 'manual', 'seed-don', 'Don', 1978, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000016', 'manual', 'seed-qayamat-se-qayamat-tak', 'Qayamat Se Qayamat Tak', 1988, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000017', 'manual', 'seed-maine-pyar-kiya', 'Maine Pyar Kiya', 1989, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000018', 'manual', 'seed-hum-aapke-hain-koun', 'Hum Aapke Hain Koun..!', 1994, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000019', 'manual', 'seed-dil-to-pagal-hai', 'Dil To Pagal Hai', 1997, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000020', 'manual', 'seed-kuch-kuch-hota-hai', 'Kuch Kuch Hota Hai', 1998, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000021', 'manual', 'seed-kabhi-khushi-kabhie-gham', 'Kabhi Khushi Kabhie Gham...', 2001, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000022', 'manual', 'seed-kal-ho-naa-ho', 'Kal Ho Naa Ho', 2003, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000023', 'manual', 'seed-rang-de-basanti', 'Rang De Basanti', 2006, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000024', 'manual', 'seed-chak-de-india', 'Chak De! India', 2007, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000025', 'manual', 'seed-3-idiots', '3 Idiots', 2009, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000026', 'manual', 'seed-dangal', 'Dangal', 2016, 'Hindi', 'Bollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000027', 'manual', 'seed-the-godfather', 'The Godfather', 1972, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000028', 'manual', 'seed-jaws', 'Jaws', 1975, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000029', 'manual', 'seed-star-wars', 'Star Wars', 1977, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000030', 'manual', 'seed-e-t-the-extra-terrestrial', 'E.T. the Extra-Terrestrial', 1982, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000031', 'manual', 'seed-back-to-the-future', 'Back to the Future', 1985, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000032', 'manual', 'seed-the-shawshank-redemption', 'The Shawshank Redemption', 1994, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000033', 'manual', 'seed-pulp-fiction', 'Pulp Fiction', 1994, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000034', 'manual', 'seed-forrest-gump', 'Forrest Gump', 1994, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000035', 'manual', 'seed-the-lion-king', 'The Lion King', 1994, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000036', 'manual', 'seed-toy-story', 'Toy Story', 1995, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000037', 'manual', 'seed-fight-club', 'Fight Club', 1999, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000038', 'manual', 'seed-gladiator', 'Gladiator', 2000, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000039', 'manual', 'seed-the-dark-knight', 'The Dark Knight', 2008, 'English', 'Hollywood', 'verified'),
  ('00000000-0000-4000-8000-000000000040', 'manual', 'seed-inception', 'Inception', 2010, 'English', 'Hollywood', 'verified')
on conflict (canonical_title, release_year, original_language, industry)
do update set verification_status = excluded.verification_status;

insert into public.questions (movie_id, category_label, difficulty, badly_worded_plot)
select m.id, v.category_label, v.difficulty, v.badly_worded_plot
from (values
  ('Dilwale Dulhania Le Jayenge', 1995, 'Hindi', 'Bollywood', 'Romance', 'Easy', 'A young man turns a European holiday into a very long family approval process.'),
  ('Dabangg', 2010, 'Hindi', 'Bollywood', 'Action', 'Easy', 'A police officer treats law enforcement like a family business, with sunglasses doing half the work.'),
  ('Taare Zameen Par', 2007, 'Hindi', 'Bollywood', 'Drama', 'Medium', 'An art teacher discovers that the real problem with a child was never the child.'),
  ('Hera Pheri', 2000, 'Hindi', 'Bollywood', 'Comedy', 'Easy', 'Three adults discover that one wrong phone call can become a full-time career.'),
  ('The Matrix', 1999, 'English', 'Hollywood', 'Sci-Fi', 'Easy', 'A man learns that his commute, his office and possibly reality itself are all part of a software problem.'),
  ('Jurassic Park', 1993, 'English', 'Hollywood', 'Adventure', 'Easy', 'A billionaire opens a wildlife attraction where the animals have not agreed to the terms and conditions.'),
  ('Andhadhun', 2018, 'Hindi', 'Bollywood', 'Thriller', 'Hard', 'A musician''s professional commitment to pretending not to see things becomes unusually difficult to maintain.'),
  ('Harry Potter and the Philosopher''s Stone', 2001, 'English', 'Hollywood', 'Fantasy', 'Easy', 'An underage orphan receives a school invitation and immediately finds out the school has a serious safety problem.'),
  ('Veer-Zaara', 2004, 'Hindi', 'Bollywood', 'Romance', 'Medium', 'A man spends decades proving that a very long-distance relationship can outlast several governments.'),
  ('Home Alone', 1990, 'English', 'Hollywood', 'Comedy', 'Easy', 'A child gets the house to himself and responds to a home security issue with elaborate engineering.')
) as v(title, release_year, language, industry, category_label, difficulty, badly_worded_plot)
join public.movies m
  on m.canonical_title = v.title
 and m.release_year = v.release_year
 and m.original_language = v.language
 and m.industry = v.industry
where not exists (
  select 1 from public.questions q
  where q.movie_id = m.id and q.badly_worded_plot = v.badly_worded_plot
);
