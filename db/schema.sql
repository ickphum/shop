-- Shop schema (MySQL 5.7+ / MariaDB 10.3+). utf8mb4 throughout.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS categories (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_id  INT UNSIGNED NULL,
  name       VARCHAR(120) NOT NULL,
  slug       VARCHAR(140) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_category_slug (parent_id, slug),
  CONSTRAINT fk_category_parent FOREIGN KEY (parent_id) REFERENCES categories (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- category_id is the deepest category the product belongs to:
--   section                      (e.g. Drawings)
--   section > series_group       (e.g. Handmade Prints by Category > Focus)
--   section > group > series     (e.g. ... > Botanical > Orchids)
-- Images are NOT stored here: they live in client/public/images/products/<id>/1.jpg, 2.jpg, ...
CREATE TABLE IF NOT EXISTS products (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id        INT UNSIGNED NOT NULL,
  name               VARCHAR(200) NOT NULL,
  slug               VARCHAR(220) NOT NULL,
  price_aud          DECIMAL(10,2) NOT NULL,
  tax_excluded       TINYINT(1) NOT NULL DEFAULT 1,
  quantity           INT NOT NULL DEFAULT 0,
  available          TINYINT(1) NOT NULL DEFAULT 1,      -- 0 = hidden from sale / "unavailable"
  short_description  TEXT NULL,
  description        TEXT NULL,
  medium             VARCHAR(255) NULL,
  process            VARCHAR(255) NULL,
  paper_dimensions   VARCHAR(100) NULL,
  image_dimensions   VARCHAR(100) NULL,
  unique_versions    SMALLINT UNSIGNED NULL,
  prints_per_set     SMALLINT UNSIGNED NULL,
  edition_size       SMALLINT UNSIGNED NULL,
  signed             TINYINT(1) NOT NULL DEFAULT 0,
  delivery_estimate  VARCHAR(100) NULL,
  sort_order         INT NOT NULL DEFAULT 0,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_product_slug (slug),
  KEY ix_product_category (category_id),
  CONSTRAINT fk_product_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
