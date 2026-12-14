const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs').promises;
const { body, validationResult } = require('express-validator');
const ExcelFile = require('../models/ExcelFile');
const { auth } = require('../middleware/auth');

const router = express.Router();
const toNumericValue = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeSheetRows = (sheet) => sheet.data.map(row => {
  if (!Array.isArray(row)) return row;
  return sheet.headers.reduce((normalized, header, index) => {
    normalized[header] = row[index] ?? '';
    return normalized;
  }, {});
});

// Configure multer for file upload
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();
  const allowedExtensions = ['.xls', '.xlsx', '.csv'];

  if (allowedExtensions.includes(extension)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only Excel files (.xls, .xlsx) and CSV files are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Helper function to parse Excel file
const parseExcelFile = (filePath) => {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheets = [];

    workbook.SheetNames.forEach(sheetName => {
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: '',
        blankrows: false
      });
      
      const headerRowIdx = jsonData.findIndex(row => {
        const values = row.filter(value => value !== null && value !== undefined && String(value).trim() !== '');
        return values.length >= 2 || (values.length === 1 && row.length >= 2);
      });
      if (headerRowIdx === -1) return;

      const usedHeaders = new Map();
      const uniqueHeaders = new Set();
      const headers = jsonData[headerRowIdx].map((header, index) => {
        const base = String(header ?? '').trim() || `Column ${index + 1}`;
        let count = usedHeaders.get(base) || 0;
        let candidate;
        do {
          count += 1;
          candidate = count === 1 ? base : `${base} (${count})`;
        } while (uniqueHeaders.has(candidate));
        usedHeaders.set(base, count);
        uniqueHeaders.add(candidate);
        return candidate;
      });

      const data = jsonData
        .slice(headerRowIdx + 1)
        .filter(row => row.some(value => value !== null && value !== undefined && String(value).trim() !== ''))
        .map(row => {
          const rowData = {};
          headers.forEach((header, index) => {
            rowData[header] = row[index] !== undefined && row[index] !== null ? row[index] : '';
          });
          return rowData;
        });

      if (data.length === 0) return;

      sheets.push({
        name: sheetName,
        headers: headers,
        data: data,
        rowCount: data.length,
        columnCount: headers.length
      });
    });

    return sheets;
  } catch (error) {
    throw new Error('Error parsing Excel file: ' + error.message);
  }
};

// @route   POST /api/excel/upload
// @desc    Upload Excel file
// @access  Private
router.post('/upload', auth, upload.array('file'), [
  body('description')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('tags')
    .optional()
    .custom((value) => {
      if (typeof value === 'string') {
        try {
          JSON.parse(value);
          return true;
        } catch (e) {
          throw new Error('Tags must be a valid JSON string');
        }
      }
      return true;
    })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors.array() 
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ 
        error: 'No files uploaded' 
      });
    }

    // Parse tags from JSON string
    let tags = [];
    if (req.body.tags) {
      try {
        tags = JSON.parse(req.body.tags);
        if (!Array.isArray(tags)) {
          tags = [];
        }
      } catch (error) {
        tags = [];
      }
    }

    const uploadedFiles = [];
    for (const file of req.files) {
      // Parse the Excel file
      const sheets = parseExcelFile(file.path);
      if (sheets.length === 0) {
        // Delete the uploaded file if it's empty
        await fs.unlink(file.path);
        continue;
      }
      // Create Excel file record
      const excelFile = new ExcelFile({
        filename: file.filename,
        originalName: file.originalname,
        filePath: file.path,
        fileSize: file.size,
        mimeType: file.mimetype,
        sheets: sheets,
        uploadedBy: req.user._id,
        description: req.body.description || '',
        tags: tags
      });
      await excelFile.save();
      uploadedFiles.push({
        id: excelFile._id,
        filename: excelFile.filename,
        originalName: excelFile.originalName,
        fileSizeMB: excelFile.fileSizeMB,
        sheets: excelFile.sheets.map(sheet => ({
          name: sheet.name,
          rowCount: sheet.rowCount,
          columnCount: sheet.columnCount,
          headers: sheet.headers
        })),
        uploadedAt: excelFile.createdAt
      });
    }

    if (uploadedFiles.length === 0) {
      return res.status(400).json({
        error: 'No usable data found. Add at least one populated row below the column headers and upload again.'
      });
    }

    res.status(201).json({
      message: 'Files uploaded successfully',
      files: uploadedFiles
    });
  } catch (error) {
    console.error('Upload error:', error);
    // Clean up uploaded files if they exist
    if (req.files) {
      for (const file of req.files) {
        try {
          await fs.unlink(file.path);
        } catch (unlinkError) {
          console.error('Error deleting file:', unlinkError);
        }
      }
    }
    res.status(500).json({ 
      error: 'Server error during file upload',
      message: error.message 
    });
  }
});

// @route   GET /api/excel/:id/data
// @desc    Get Excel file data
// @access  Private
router.get('/:id/data', auth, async (req, res) => {
  try {
    const file = await ExcelFile.findOne({
      _id: req.params.id,
      uploadedBy: req.user._id
    });

    if (!file) {
      return res.status(404).json({ 
        error: 'File not found' 
      });
    }

    // Get the first sheet data
    const sheet = file.sheets[0];
    if (!sheet) {
      return res.status(404).json({ 
        error: 'No data found in file' 
      });
    }

    res.json({
      filename: file.originalName,
      size: file.fileSize,
      uploadDate: file.createdAt,
      headers: sheet.headers,
      data: normalizeSheetRows(sheet)
    });
  } catch (error) {
    console.error('Get file data error:', error);
    res.status(500).json({ 
      error: 'Server error while fetching file data' 
    });
  }
});

// @route   POST /api/excel/:id/analyze
// @desc    Analyze Excel file data for charts
// @access  Private
router.post('/:id/analyze', auth, async (req, res) => {
  try {
    const { xAxis, yAxis, chartType = 'bar', aggregation = 'sum' } = req.body;

    if (!xAxis || !yAxis) {
      return res.status(400).json({ 
        error: 'X-Axis and Y-Axis are required' 
      });
    }
    if (!['bar', 'line', 'pie', 'histogram', 'all'].includes(chartType)) {
      return res.status(400).json({ error: 'Unsupported chart type' });
    }
    if (!['sum', 'average', 'count'].includes(aggregation)) {
      return res.status(400).json({ error: 'Unsupported aggregation' });
    }

    const file = await ExcelFile.findOne({
      _id: req.params.id,
      uploadedBy: req.user._id
    });

    if (!file) {
      return res.status(404).json({ 
        error: 'File not found' 
      });
    }

    const sheet = file.sheets[0];
    if (!sheet) {
      return res.status(404).json({ 
        error: 'No data found in file' 
      });
    }

    if (!sheet.headers.includes(xAxis) || !sheet.headers.includes(yAxis)) {
      return res.status(400).json({ error: 'Invalid column names' });
    }

    const dataRows = normalizeSheetRows(sheet);
    const yValues = dataRows
      .map(row => row[yAxis])
      .filter(value => value !== null && value !== undefined && String(value).trim() !== '');
    const numericY = yValues.length > 0 && yValues.every(value => toNumericValue(value) !== null);
    const effectiveAggregation = numericY ? aggregation : 'count';

    if (chartType === 'histogram') {
      const values = dataRows
        .map(row => row[yAxis])
        .filter(value => value !== null && value !== undefined && String(value).trim() !== '')
        .map(toNumericValue)
        .filter(value => value !== null);

      if (values.length === 0) {
        return res.status(400).json({
          error: 'A histogram requires numeric values in the selected Y-axis column'
        });
      }

      const { minimum, maximum } = values.reduce((range, value) => ({
        minimum: Math.min(range.minimum, value),
        maximum: Math.max(range.maximum, value)
      }), { minimum: Infinity, maximum: -Infinity });
      if (minimum === maximum) {
        return res.json({
          labels: [String(minimum)],
          datasets: [{ label: `Count of ${yAxis}`, data: [values.length] }],
          chartType,
          xAxis,
          yAxis,
          aggregation: 'count'
        });
      }

      const binCount = Math.min(20, Math.max(1, Math.ceil(Math.sqrt(values.length))));
      const binWidth = (maximum - minimum) / binCount;
      const bins = Array(binCount).fill(0);
      values.forEach(value => {
        const index = Math.min(binCount - 1, Math.floor((value - minimum) / binWidth));
        bins[index] += 1;
      });

      const labels = bins.map((_, index) => {
        const start = minimum + index * binWidth;
        const end = index === binCount - 1 ? maximum : start + binWidth;
        return `${start.toPrecision(4)} - ${end.toPrecision(4)}`;
      });

      return res.json({
        labels,
        datasets: [{ label: `Count of ${yAxis}`, data: bins }],
        chartType,
        xAxis,
        yAxis,
        aggregation: 'count'
      });
    }

    const groups = new Map();
    dataRows.forEach(row => {
      const rawXValue = row[xAxis];
      const rawYValue = row[yAxis];
      if (
        rawXValue === null || rawXValue === undefined || String(rawXValue).trim() === '' ||
        rawYValue === null || rawYValue === undefined || String(rawYValue).trim() === ''
      ) return;

      const xValue = String(rawXValue).trim();
      if (!groups.has(xValue)) groups.set(xValue, { sum: 0, count: 0 });
      const group = groups.get(xValue);

      if (effectiveAggregation === 'count') {
        group.count += 1;
      } else {
        group.sum += Number(rawYValue);
        group.count += 1;
      }
    });

    const labels = Array.from(groups.keys());
    const data = labels.map(label => {
      const group = groups.get(label);
      if (effectiveAggregation === 'count') return group.count;
      return effectiveAggregation === 'average' && group.count > 0 ? group.sum / group.count : group.sum;
    });

    if (labels.length === 0) {
      return res.status(400).json({
        error: 'The selected columns contain no rows with usable values'
      });
    }
    if (chartType === 'pie' && data.some(value => value < 0)) {
      return res.status(400).json({
        error: 'Pie charts require non-negative values; choose a different chart type or aggregation'
      });
    }
    if (chartType === 'pie' && data.every(value => value === 0)) {
      return res.status(400).json({
        error: 'Pie charts require at least one value greater than zero'
      });
    }

    res.json({
      labels,
      datasets: [{
        label: effectiveAggregation === 'count' ? `Count of ${yAxis}` :
          effectiveAggregation === 'average' ? `Average ${yAxis}` : `Sum of ${yAxis}`,
        data
      }],
      chartType,
      xAxis,
      yAxis,
      aggregation: effectiveAggregation
    });
  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({ 
      error: 'Server error during analysis' 
    });
  }
});

// @route   GET /api/excel/:id/download
// @desc    Download Excel file
// @access  Private
router.get('/:id/download', auth, async (req, res) => {
  try {
    const file = await ExcelFile.findOne({
      _id: req.params.id,
      uploadedBy: req.user._id
    });

    if (!file) {
      return res.status(404).json({ 
        error: 'File not found' 
      });
    }

    res.download(file.filePath, file.originalName);
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ 
      error: 'Server error during download' 
    });
  }
});

// @route   GET /api/excel/files
// @desc    Get all Excel files for user
// @access  Private
router.get('/files', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
    
    const query = { uploadedBy: req.user._id };
    
    if (search) {
      query.$or = [
        { originalName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const files = await ExcelFile.find(query)
      .sort(sortOptions)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .select('-sheets.data')
      .populate('uploadedBy', 'username email');

    const total = await ExcelFile.countDocuments(query);

    res.json({
      files,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalFiles: total,
        hasNext: page * limit < total,
        hasPrev: page > 1
      }
    });
  } catch (error) {
    console.error('Get files error:', error);
    res.status(500).json({ 
      error: 'Server error while fetching files' 
    });
  }
});

// @route   GET /api/excel/files/:id
// @desc    Get specific Excel file with data
// @access  Private
router.get('/files/:id', auth, async (req, res) => {
  try {
    const file = await ExcelFile.findOne({
      _id: req.params.id,
      uploadedBy: req.user._id
    }).populate('uploadedBy', 'username email');

    if (!file) {
      return res.status(404).json({ 
        error: 'File not found' 
      });
    }

    // Update access count and last accessed
    file.accessCount += 1;
    file.lastAccessed = new Date();
    await file.save();

    res.json({
      file: {
        id: file._id,
        filename: file.filename,
        originalName: file.originalName,
        fileSizeMB: file.fileSizeMB,
        sheets: file.sheets,
        description: file.description,
        tags: file.tags,
        uploadedBy: file.uploadedBy,
        uploadedAt: file.createdAt,
        lastAccessed: file.lastAccessed,
        accessCount: file.accessCount
      }
    });
  } catch (error) {
    console.error('Get file error:', error);
    res.status(500).json({ 
      error: 'Server error while fetching file' 
    });
  }
});

// @route   DELETE /api/excel/files/:id
// @desc    Delete Excel file
// @access  Private
router.delete('/files/:id', auth, async (req, res) => {
  try {
    const file = await ExcelFile.findOne({
      _id: req.params.id,
      uploadedBy: req.user._id
    });

    if (!file) {
      return res.status(404).json({ 
        error: 'File not found' 
      });
    }

    // Delete physical file
    try {
      await fs.unlink(file.filePath);
    } catch (unlinkError) {
      console.error('Error deleting physical file:', unlinkError);
    }

    // Delete from database
    await ExcelFile.findByIdAndDelete(req.params.id);

    res.json({
      message: 'File deleted successfully'
    });
  } catch (error) {
    console.error('Delete file error:', error);
    res.status(500).json({ 
      error: 'Server error while deleting file' 
    });
  }
});

// @route   GET /api/excel/chart-data/:id/:sheetName
// @desc    Get chart data for specific sheet
// @access  Private
router.get('/chart-data/:id/:sheetName', auth, async (req, res) => {
  try {
    const { id, sheetName } = req.params;
    const { xColumn, yColumn, chartType = 'bar', aggregation = 'sum' } = req.query;

    const file = await ExcelFile.findOne({
      _id: id,
      uploadedBy: req.user._id
    });

    if (!file) {
      return res.status(404).json({ 
        error: 'File not found' 
      });
    }

    const sheet = file.sheets.find(s => s.name === sheetName);
    if (!sheet) {
      return res.status(404).json({ 
        error: 'Sheet not found' 
      });
    }

    if (!xColumn || !yColumn) {
      return res.status(400).json({ 
        error: 'X and Y columns are required' 
      });
    }
    if (!['sum', 'average', 'count'].includes(aggregation)) {
      return res.status(400).json({ error: 'Unsupported aggregation' });
    }

    if (!sheet.headers.includes(xColumn) || !sheet.headers.includes(yColumn)) {
      return res.status(400).json({ 
        error: 'Invalid column names' 
      });
    }

    const yValues = sheet.data
      .map(row => row[yColumn])
      .filter(value => value !== null && value !== undefined && String(value).trim() !== '');
    const numericY = yValues.length > 0 && yValues.every(value => toNumericValue(value) !== null);
    const countOnly = !numericY || aggregation === 'count';
    const groupedData = new Map();
    sheet.data.forEach(row => {
      const rawX = row[xColumn];
      const rawY = row[yColumn];
      if (
        rawX === null || rawX === undefined || String(rawX).trim() === '' ||
        rawY === null || rawY === undefined || String(rawY).trim() === ''
      ) return;
      const xValue = String(rawX).trim();
      const group = groupedData.get(xValue) || { sum: 0, count: 0 };
      if (countOnly) {
        group.count += 1;
      } else {
        group.sum += toNumericValue(rawY);
        group.count += 1;
      }
      groupedData.set(xValue, group);
    });

    const labels = Array.from(groupedData.keys());
    if (labels.length === 0) {
      return res.status(400).json({ error: 'The selected columns contain no rows with usable values' });
    }
    const values = labels.map(label => {
      const group = groupedData.get(label);
      if (countOnly) return group.count;
      return aggregation === 'average' ? group.sum / group.count : group.sum;
    });
    if (chartType === 'pie' && (values.some(value => value < 0) || values.every(value => value === 0))) {
      return res.status(400).json({
        error: 'Pie charts require non-negative values and at least one value greater than zero'
      });
    }
    const chartData = {
      labels,
      datasets: [{
        label: countOnly ? `Count of ${yColumn}` :
          aggregation === 'average' ? `Average ${yColumn}` : `Sum of ${yColumn}`,
        data: values,
        backgroundColor: 'rgba(54, 162, 235, 0.6)',
        borderColor: 'rgba(54, 162, 235, 1)',
        borderWidth: 1
      }]
    };

    res.json({
      chartData,
      metadata: {
        xColumn,
        yColumn,
        chartType,
        totalDataPoints: groupedData.size
      }
    });
  } catch (error) {
    console.error('Chart data error:', error);
    res.status(500).json({ 
      error: 'Server error while generating chart data' 
    });
  }
});

module.exports = router; 