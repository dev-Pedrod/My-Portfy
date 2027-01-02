-- Path materializado cresce com a profundidade; VARCHAR(255) estourava na profundidade 19.
ALTER TABLE post_comments ALTER COLUMN path TYPE TEXT;
