import "dotenv/config";
import connectDB from "./db/index.js";
import { app } from "./app.js";
import { validateEnv } from "./utils/validateEnv.js";

validateEnv();

const PORT = process.env.PORT || 8001;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server is running at port : ${PORT}`);
    });
  })
  .catch((error) => {
    console.log("MONGODB connection failed !!!", error);
  });