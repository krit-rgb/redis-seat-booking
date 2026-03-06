import express from "express";
import { createClient } from "redis";
import { v4 as uuidv4 } from "uuid";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const redisClient = createClient({
  username: process.env.REDIS_USERNAME,
  password: process.env.REDIS_PASSWORD,
  socket: {
    host: process.env.REDIS_HOST,
    port: process.env.REDIS_PORT
  }
});

redisClient.on("error", (err) => {
  console.error("Redis Error:", err);
});

await redisClient.connect();
console.log("Redis Connected");

app.post("/book", async (req, res) => {
  const { seatId } = req.body;

  if (!seatId) {
    return res.status(400).json({ message: "Seat ID required" });
  }

  const lockKey = `lock:${seatId}`;
  const lockValue = uuidv4();

  const lock = await redisClient.set(lockKey, lockValue, {
    NX: true,
    PX: 5000
  });

  if (!lock) {
    return res.status(409).json({
      message: "Seat is currently locked. Try again."
    });
  }

  try {
    await new Promise(resolve => setTimeout(resolve, 2000));

    return res.json({
      message: `Seat ${seatId} booked successfully`
    });

  } finally {
    const currentValue = await redisClient.get(lockKey);
    if (currentValue === lockValue) {
      await redisClient.del(lockKey);
    }
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});