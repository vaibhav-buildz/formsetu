begin;
-- Existing certificate URLs must no longer grant permanent public access.
update storage.buckets set public=false where id='certificates';
commit;
