import mongoose from "mongoose";
import Movie from "../models/Movie.js";
import { findSimilarMovies, saveSearchHistory } from "../services/search.js";

export const getAllMovies = async (req, res) => {
  try {
    const { genre, page: requestedPage = "1", limit: requestedLimit = "20" } = req.query;
    const page = Number(requestedPage);
    const limit = Number(requestedLimit);
    const skip = (page - 1) * limit;
    if (
      typeof requestedPage !== "string" ||
      typeof requestedLimit !== "string" ||
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !Number.isSafeInteger(skip)
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be a positive integer and limit must be between 1 and 100",
      });
    }

    if (genre !== undefined && (typeof genre !== "string" || genre.length > 100)) {
      return res.status(400).json({
        success: false,
        message: "Genre must be a string of at most 100 characters",
      });
    }

    const selectedGenre = genre?.trim();
    const filter = selectedGenre ? { genres: selectedGenre } : {};

    const [movies, totalMovies] = await Promise.all([
      Movie.find(filter, { embedding: 0 })
        .sort({ _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Movie.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      movies,
      totalMovies,
      currentPage: page,
      totalPages: Math.ceil(totalMovies / limit),
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch movies",
    });
  }
};

export const getMovieById = async (req, res) => {
  try {
    const { movieId } = req.params;

    const movie = await Movie.findById(movieId, { embedding: 0 }).lean();

    if (!movie) {
      return res.status(404).json({
        success: false,
        message: "Movie not found",
      });
    }

    return res.status(200).json({
      success: true,
      movie,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch movie",
    });
  }
};

export const getPopularMovies = async (req, res) => {
  try {
    const movies = await Movie.find({}, { embedding: 0 })
      .sort({ popularity: -1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      movies,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch popular movies",
    });
  }
};

export const getTopRatedMovies = async (req, res) => {
  try {
    const movies = await Movie.find(
      {
        voteAverage: {
          $gt: 0,
        },
      },
      {
        embedding: 0,
      },
    )
      .sort({
        voteAverage: -1,
        voteCount: -1,
      })
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      movies,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch top rated movies",
    });
  }
};

export const getLatestMovies = async (req, res) => {
  try {
    const movies = await Movie.find({}, { embedding: 0 })
      .sort({ year: -1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      movies,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch latest movies",
    });
  }
};

export const getMoviesByGenre = async (req, res) => {
  try {
    const { genre } = req.params;

    const movies = await Movie.find(
      {
        genres: {
          $regex: genre,
          $options: "i",
        },
      },
      {
        embedding: 0,
      },
    )
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      movies,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch movies",
    });
  }
};

export const searchMoviesByTitle = async (req, res) => {
  try {
    const { q } = req.query;

    if (!q?.trim()) {
      return res.status(200).json({
        success: true,
        movies: [],
        count: 0,
      });
    }

    const query = q.trim();

    if (req.userId) {
      saveSearchHistory({
        user: req.userId,
        query,
        type: "title",
      }).catch(console.error);
    }

    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const regex = new RegExp(`\\b${escapedQuery}\\b`, "i");

    const movies = await Movie.find(
      {
        title: regex,
      },
      {
        embedding: 0,
      },
    )
      .sort({ popularity: -1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      movies,
      count: movies.length,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to search movies",
    });
  }
};
export const getSimilarMovies = async (req, res) => {
  try {
    const { id } = req.query;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid movie id",
      });
    }

    const movies = await findSimilarMovies(id);

    return res.status(200).json({
      success: true,
      movies,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch similar movies",
    });
  }
};
