// Fills the database with the starter catalogue (categories, subcategories
// and products). Safe to run many times: existing documents are left as they
// are, only missing ones are created.
//
//   pnpm seed
//
import "dotenv/config";
import path from "node:path";
import mongoose from "mongoose";

import connectDB from "../db/index.js";
import Category from "../models/category.model.js";
import Subcategory from "../models/subcategory.model.js";
import Product from "../models/product.model.js";
import { slugify } from "../utils/slugify.js";

if (
  process.env.NODE_ENV === "production" &&
  !process.argv.includes("--force")
) {
  console.error("Refusing to seed in production. Use --force to override.");
  process.exit(1);
}

// Images live in the frontend's public/image folder, so they are stored as
// relative URLs. Replace them later with real uploads from the admin API.
const CATALOGUE = [
  {
    category: "Grain",
    subcategories: [
      {
        name: "Rice",
        products: [
          {
            name: "Premium Basmati Rice",
            description:
              "Long-grain basmati rice, aromatic and perfect for special occasions.",
            price: 1200,
            unit: "50kg bag",
            weight: 50,
            image: "basmati.jpg",
            featured: true,
          },
        ],
      },
      {
        name: "Wheat",
        products: [
          {
            name: "Wheat Grains",
            description:
              "High-quality wheat grains suitable for chapati and baking.",
            price: 850,
            unit: "50kg bag",
            weight: 50,
            image: "Wheat.jpg",
            featured: true,
          },
        ],
      },
    ],
  },
  {
    category: "Seed",
    subcategories: [
      {
        name: "Oilseeds",
        products: [
          {
            name: "Yellow Mustard Seeds",
            description:
              "Pure yellow mustard seeds, ideal for pickles and tempering.",
            price: 450,
            unit: "25kg bag",
            weight: 25,
            image: "offer3.jpg",
          },
          {
            name: "Black Sesame Seeds",
            description:
              "High-quality black sesame seeds rich in flavor and nutrition.",
            price: 700,
            unit: "10kg bag",
            weight: 10,
            image: "tal.jpg",
          },
        ],
      },
      {
        name: "Groundnut",
        products: [
          {
            name: "Hybrid Groundnut Seeds",
            description: "Fresh hybrid groundnut seeds for a strong harvest.",
            price: 249,
            unit: "pack",
            weight: 1,
            image: "Ground-nuts.jpg",
            featured: true,
          },
        ],
      },
      {
        name: "Wheat Seeds",
        products: [
          {
            name: "Premium Wheat Seeds",
            description: "Quality wheat seeds for farmers.",
            price: 179,
            unit: "kg",
            weight: 1,
            image: "Wheat.jpg",
          },
        ],
      },
    ],
  },
  {
    category: "Pulse",
    subcategories: [
      {
        name: "Soybean",
        products: [
          {
            name: "Soybean",
            description: "Protein-rich soybeans for all your healthy meal needs.",
            price: 600,
            unit: "40kg bag",
            weight: 40,
            image: "soyabeen.jpg",
          },
        ],
      },
    ],
  },
  {
    category: "Fertilizer",
    subcategories: [
      {
        name: "Organic",
        products: [
          {
            name: "Organic Fertilizer",
            description: "Organic fertilizer for healthy soil.",
            price: 299,
            unit: "bag",
            weight: 5,
            image: "organic-fertilizer.jpg",
            featured: true,
          },
        ],
      },
      {
        name: "Combos",
        products: [
          {
            name: "Crop Care Combo",
            description: "Crop care combo for your farming needs.",
            price: 399,
            unit: "kit",
            weight: 3,
            image: "offer2.jpg",
            featured: true,
          },
        ],
      },
    ],
  },
];

// Sample values. Adjust stock, GST and batch details in the admin panel.
const DEFAULTS = {
  stock: 100,
  lowStockLimit: 10,
  gstPercentage: 5,
};

const findOrCreate = async (Model, slug, data) => {
  const existing = await Model.findOne({ Slug: slug });
  if (existing) return { doc: existing, created: false };

  const doc = await Model.create({ ...data, Slug: slug });
  return { doc, created: true };
};

const run = async () => {
  const counts = { created: 0, existing: 0 };
  const track = ({ created }) => {
    counts[created ? "created" : "existing"] += 1;
  };

  await connectDB();

  for (const group of CATALOGUE) {
    const category = await findOrCreate(
      Category,
      slugify(group.category),
      { Name: group.category }
    );
    track(category);

    for (const sub of group.subcategories) {
      const subcategory = await findOrCreate(
        Subcategory,
        slugify(`${group.category}-${sub.name}`),
        { Name: sub.name, Category_id: category.doc._id }
      );
      track(subcategory);

      for (const item of sub.products) {
        const slug = slugify(item.name);

        const product = await findOrCreate(Product, slug, {
          Subcategory_id: subcategory.doc._id,
          Name: item.name,
          Description: item.description,
          Price: item.price,
          Stock: DEFAULTS.stock,
          Unit: item.unit,
          Weight: item.weight,
          gstPercentage: DEFAULTS.gstPercentage,
          lowStockLimit: DEFAULTS.lowStockLimit,
          batchNumber: `SGA-${slug.toUpperCase()}-001`,
          isFeatured: Boolean(item.featured),
          isActive: true,
          Images: [
            {
              url: `/image/${item.image}`,
              public_id: `local/${path.parse(item.image).name}`,
            },
          ],
        });
        track(product);
      }
    }
  }

  console.log(
    `Seed finished: ${counts.created} created, ${counts.existing} already existed.`
  );
};

run()
  .catch((error) => {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());