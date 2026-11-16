-- Removes the throw-away subjects that automated tests leave in a DEV database, keeping only the
-- official demo subjects. Run by hand against the dev DB only:
--   docker exec -i edu-platform-postgres-1 psql -U nata3lm -d nata3lm < scripts/clean-test-courses.sql
begin;

create temp table junk_courses on commit drop as
  select id from courses
  where slug not in ('demo-data-structures', 'demo-digital-logic', 'demo-qudurat-quant');

create temp table junk_products on commit drop as
  select distinct product_id as id from product_items
  where course_id in (select id from junk_courses);

create temp table junk_orders on commit drop as
  select id from orders where product_id in (select id from junk_products);

delete from refund_requests where order_id in (select id from junk_orders);
delete from payments where order_id in (select id from junk_orders);
delete from orders where id in (select id from junk_orders);
delete from activation_codes where product_id in (select id from junk_products);
delete from activation_code_batches where product_id in (select id from junk_products);
delete from enrollments where course_id in (select id from junk_courses);
delete from product_items where product_id in (select id from junk_products);
delete from products where id in (select id from junk_products);
delete from courses where id in (select id from junk_courses);

select count(*) as courses_left from courses;
commit;
