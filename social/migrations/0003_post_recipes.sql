-- Posts store the poster's recipe (JSON, about 3 KB) instead of an image: browsers redraw it
-- with the studio's renderers and TMDB artwork. image_key stays '' for recipe posts; posts
-- made before this keep their image in post_images.
ALTER TABLE posts ADD COLUMN recipe TEXT;
