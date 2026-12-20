import fs from "node:fs";
import assert from "node:assert/strict";
export async function checkStarters(db, uid) {
  const snapshot = async () =>
    (
      await db.query(
        "select to_jsonb(p) - 'starter_journey' - 'welcome_pending' as profile,(select jsonb_agg(to_jsonb(c)-'origin' order by c.id) from plant_collection c where c.user_id=p.user_id) as plants from profiles p where user_id=$1",
        [uid],
      )
    ).rows;
  const before = await snapshot();
  await db.exec("alter table auth.users add column if not exists raw_app_meta_data jsonb");
  const sql = fs.readFileSync("server/starters.sql", "utf8");
  await db.exec(sql);
  const id = crypto.randomUUID();
  const join = (player) =>
    db.query("insert into auth.users values($1,'{}','{\"telegram_id\":1234}')", [player]);
  await join(id);
  await assert.rejects(join(crypto.randomUUID()));
  await db.exec(sql);
  assert.deepEqual(await snapshot(), before);
  await db.exec(
    "create or replace function auth.uid() returns uuid language sql as $$select '" +
      id +
      "'::uuid$$;",
  );
  const guardians = async () =>
    (
      await db.query(
        "select species,genetic_stage,origin from plant_collection where user_id=auth.uid() order by species",
      )
    ).rows;
  assert.deepEqual(
    await guardians(),
    [0, 5].map((species) => ({ species, genetic_stage: 0, origin: "Starter" })),
  );
  assert.deepEqual(
    (await db.query("select selected_deck,welcome_pending from profiles where user_id=auth.uid()"))
      .rows[0],
    { selected_deck: [0, 5], welcome_pending: true },
  );
  await assert.rejects(
    db.exec("delete from plant_collection where user_id=auth.uid() and species=0"),
  );
  await assert.rejects(
    db.query("update plant_collection set user_id=$1 where user_id=auth.uid()", [uid]),
  );
  await assert.rejects(db.exec(
    "insert into hybrid_experiments(user_id,a,b,kind,base,rank,source_a,source_b,specimen) select auth.uid(),0,5,6,0,0,a.id,b.id,gen_random_uuid() from plant_collection a join plant_collection b using(user_id) where a.user_id=auth.uid() and a.species=0 and b.species=5"
  ),/Protected guardian/);
  await assert.rejects(db.exec("select update_game_deck('{0}')"));
  await assert.rejects(db.exec("select update_game_deck('{0,1}')"));
  await assert.rejects(db.exec("select update_game_deck('{0,0}')"));
  await db.exec(
    "set role authenticated;select update_game_deck('{0,5}');select welcome_guardians();select welcome_guardians();reset role",
  );
  assert.equal(
    (await db.query("select welcome_pending from profiles where user_id=auth.uid()")).rows[0]
      .welcome_pending,
    false,
  );
  assert.equal(
    (await db.query("select * from money_events where owner=auth.uid()")).rows.length,
    0,
  );
  await db.exec(
    "update plant_collection set genetic_stage=1 where user_id=auth.uid() and species=0",
  );
  assert.equal((await guardians())[0].genetic_stage, 1);
  await assert.rejects(db.exec("select elemental_action(gen_random_uuid(),'summon','{}',1,true)"));
  assert.equal((await guardians()).length, 2);
  console.log("Starter Guardians OK");
}
