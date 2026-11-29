-- The practice database for the SQL course: a small online shop. Lessons copy it into /workspace/shop.db.
CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  joined TEXT NOT NULL
);
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  product TEXT NOT NULL,
  amount INTEGER NOT NULL,      -- in rupees
  ordered_on TEXT NOT NULL
);
INSERT INTO customers VALUES
  (1, 'Asha Patil', 'Pune', '2024-01-15'),
  (2, 'Rahul Mehta', 'Mumbai', '2024-02-03'),
  (3, 'Sara Khan', 'Pune', '2024-03-22'),
  (4, 'Liam Carter', 'London', '2024-04-10'),
  (5, 'Mei Chen', 'Singapore', '2024-05-05'),
  (6, 'Arjun Rao', 'Bengaluru', '2024-06-18'),
  (7, 'Priya Nair', 'Pune', '2024-07-01'),
  (8, 'Tom Becker', 'Berlin', '2024-08-12');
INSERT INTO orders VALUES
  (1, 1, 'Keyboard', 2500, '2024-09-01'),
  (2, 1, 'Mouse', 800, '2024-09-03'),
  (3, 2, 'Monitor', 12000, '2024-09-05'),
  (4, 3, 'Laptop stand', 1500, '2024-09-07'),
  (5, 4, 'Keyboard', 2500, '2024-09-10'),
  (6, 5, 'Headphones', 4000, '2024-09-12'),
  (7, 5, 'Mouse', 800, '2024-09-15'),
  (8, 6, 'Laptop', 65000, '2024-09-18'),
  (9, 7, 'Monitor', 12000, '2024-09-20'),
  (10, 7, 'Keyboard', 2500, '2024-09-21'),
  (11, 1, 'Webcam', 3000, '2024-09-25'),
  (12, 2, 'Mouse', 800, '2024-09-28');
