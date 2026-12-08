import { beforeEach, describe, expect, it } from "vitest";
import { createVoteRooms, ROOM_IDLE_MS, type VoteRooms } from "~/server/voteRooms.server";

// Seam: the in-memory voting rooms of one institution — what the teacher opens and reads,
// and what an anonymous student sees and casts. Nothing here is ever written to a database.
let clock = 0;
let rooms: VoteRooms;
const V1 = "6b3f0c1e-1d2a-4c5b-8e9f-0a1b2c3d4e5f";
const V2 = "7c4a1d2f-2e3b-4d6c-9f0a-1b2c3d4e5f60";

beforeEach(() => {
  clock = 1_000;
  rooms = createVoteRooms({ now: () => clock });
});

const openAsked = () => {
  const { code } = rooms.open("t1", "lesson:c1:l1");
  rooms.ask("t1", code, { id: "3:1", text: "Een sleutel is uniek." });
  return code;
};

describe("a voting room", () => {
  it("gives a teacher one code per lesson, the same when asked again", () => {
    const a = rooms.open("t1", "lesson:c1:l1");
    expect(rooms.open("t1", "lesson:c1:l1").code).toBe(a.code);
    expect(rooms.open("t1", "lesson:c1:l2").code).not.toBe(a.code);
    expect(rooms.open("t2", "lesson:c1:l1").code).not.toBe(a.code);
  });

  it("shows a student nothing to vote on until the teacher asks a statement", () => {
    const { code } = rooms.open("t1", "k");
    expect(rooms.ballot(code)).toEqual({ question: null, results: null });
    expect(rooms.cast(code, { question: "3:1", voter: V1, choice: "green" })).toBe("closed");
  });

  it("counts one vote per voter, and a voter may change their mind", () => {
    const code = openAsked();
    expect(rooms.cast(code, { question: "3:1", voter: V1, choice: "red" })).toBe("ok");
    expect(rooms.cast(code, { question: "3:1", voter: V1, choice: "green" })).toBe("ok");
    expect(rooms.cast(code, { question: "3:1", voter: V2, choice: "mixed" })).toBe("ok");
    expect(rooms.view("t1", code)?.counts).toEqual({ green: 1, mixed: 1, red: 0 });
  });

  it("keeps the results from the students until the teacher shows them", () => {
    const code = openAsked();
    rooms.cast(code, { question: "3:1", voter: V1, choice: "red" });
    expect(rooms.ballot(code)).toEqual({
      question: { id: "3:1", text: "Een sleutel is uniek." },
      results: null,
    });
    rooms.reveal("t1", code, true);
    expect(rooms.ballot(code)?.results).toEqual({ green: 0, mixed: 0, red: 1 });
  });

  it("starts counting afresh for a new statement or a second round", () => {
    const code = openAsked();
    rooms.cast(code, { question: "3:1", voter: V1, choice: "red" });
    rooms.reveal("t1", code, true);
    rooms.ask("t1", code, { id: "3:2", text: "Een sleutel is uniek." });
    expect(rooms.view("t1", code)).toMatchObject({
      counts: { green: 0, mixed: 0, red: 0 },
      revealed: false,
    });
  });

  it("asking the same statement again keeps its votes", () => {
    const code = openAsked();
    rooms.cast(code, { question: "3:1", voter: V1, choice: "red" });
    rooms.ask("t1", code, { id: "3:1", text: "Een sleutel is uniek." });
    expect(rooms.view("t1", code)?.counts.red).toBe(1);
  });

  it("refuses a vote for a statement that is no longer asked", () => {
    const code = openAsked();
    rooms.ask("t1", code, { id: "4:1", text: "Iets anders." });
    expect(rooms.cast(code, { question: "3:1", voter: V1, choice: "red" })).toBe("closed");
    rooms.stop("t1", code);
    expect(rooms.cast(code, { question: "4:1", voter: V1, choice: "red" })).toBe("closed");
    expect(rooms.ballot(code)?.question).toBeNull();
  });

  it("only lets its own teacher ask, read, reveal or close", () => {
    const code = openAsked();
    expect(rooms.view("t2", code)).toBeNull();
    expect(rooms.ask("t2", code, { id: "9:1", text: "Overgenomen" })).toBeNull();
    expect(rooms.reveal("t2", code, true)).toBeNull();
    rooms.close("t2", code);
    expect(rooms.ballot(code)?.question?.id).toBe("3:1");
  });

  it("is gone once closed, and an unknown code reveals nothing", () => {
    const code = openAsked();
    rooms.close("t1", code);
    expect(rooms.ballot(code)).toBeNull();
    expect(rooms.cast(code, { question: "3:1", voter: V1, choice: "red" })).toBe("unknown");
    expect(rooms.ballot("ZZZZZZ")).toBeNull();
  });

  it("expires when the teacher has not touched it for a while", () => {
    const code = openAsked();
    clock += ROOM_IDLE_MS - 1;
    expect(rooms.view("t1", code)).not.toBeNull();
    clock += ROOM_IDLE_MS - 1;
    // Student activity does not keep a room alive.
    rooms.ballot(code);
    clock += 2;
    expect(rooms.ballot(code)).toBeNull();
  });

  it("stops counting at the cap of voters per statement", () => {
    rooms = createVoteRooms({ now: () => clock, maxVoters: 2 });
    const code = openAsked();
    const voter = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    expect(rooms.cast(code, { question: "3:1", voter: voter(1), choice: "red" })).toBe("ok");
    expect(rooms.cast(code, { question: "3:1", voter: voter(2), choice: "red" })).toBe("ok");
    expect(rooms.cast(code, { question: "3:1", voter: voter(3), choice: "red" })).toBe("full");
    // A voter already counted may still change their mind.
    expect(rooms.cast(code, { question: "3:1", voter: voter(1), choice: "green" })).toBe("ok");
  });

  it("keeps a teacher to a few open rooms: the oldest closes", () => {
    rooms = createVoteRooms({ now: () => clock, maxRoomsPerTeacher: 2 });
    const first = rooms.open("t1", "a").code;
    clock += 1;
    rooms.open("t1", "b");
    clock += 1;
    rooms.open("t1", "c");
    expect(rooms.view("t1", first)).toBeNull();
  });

  it("counts own answers by place, and refuses an answer the statement does not have", () => {
    const { code } = rooms.open("t1", "k");
    rooms.ask("t1", code, {
      id: "5:1",
      text: "Welke normaalvorm?",
      choices: ["1NF", "2NF", "3NF"],
    });
    expect(rooms.ballot(code)?.question?.choices).toEqual(["1NF", "2NF", "3NF"]);
    expect(rooms.cast(code, { question: "5:1", voter: V1, choice: "2" })).toBe("ok");
    expect(rooms.cast(code, { question: "5:1", voter: V2, choice: "green" })).toBe("invalid");
    expect(rooms.cast(code, { question: "5:1", voter: V2, choice: "3" })).toBe("invalid");
    expect(rooms.view("t1", code)?.counts).toEqual({ "0": 0, "1": 0, "2": 1 });
  });

  it("does not take a colour for a statement with own answers asked again under its id", () => {
    const code = openAsked();
    expect(rooms.cast(code, { question: "3:1", voter: V1, choice: "0" })).toBe("invalid");
  });
});
