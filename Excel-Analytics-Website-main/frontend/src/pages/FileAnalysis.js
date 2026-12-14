import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { FiArrowLeft, FiBarChart2, FiPieChart, FiTrendingUp, FiDownload, FiRefreshCw } from 'react-icons/fi';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement, Filler } from 'chart.js';
import { Bar, Pie, Line } from 'react-chartjs-2';
import axios from 'axios';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useTheme } from '../contexts/ThemeContext';
import { API_BASE_URL } from '../api';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement, Filler);

const AnalysisContainer = styled.div`
  min-height: 100vh;
  background: var(--app-background-accent);
  padding: 2rem;
  html.dark & {
    background: var(--app-background-dark);
  }
`;

const Content = styled.div`
  max-width: 1400px;
  margin: 0 auto;
`;

const Header = styled(motion.div)`
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border-radius: 20px;
  padding: 2rem;
  margin-bottom: 2rem;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
  html.dark & {
    background: rgba(31, 41, 55, 0.95);
    box-shadow: 0 8px 32px rgba(0,0,0,0.4);
  }
`;

const PageTitle = styled.h1`
  color: #2d3748;
  font-size: 2.5rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  html.dark & {
    color: var(--gray-100);
  }
`;

const BackButton = styled.button`
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  padding: 0.75rem 1.5rem;
  border-radius: 12px;
  cursor: pointer;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  transition: all 0.3s ease;
  margin-bottom: 1rem;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 25px rgba(102, 126, 234, 0.4);
  }
`;

const FileInfo = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-top: 1rem;
`;

const InfoCard = styled.div`
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  color: white;
  padding: 1rem;
  border-radius: 12px;
  text-align: center;
  transition: background 0.2s, color 0.2s;
  &:hover {
    filter: brightness(0.97);
  }
  html.dark & {
    background: linear-gradient(135deg, #232946 0%, #3a3f5a 100%);
    color: var(--gray-100);
    border: 1px solid var(--gray-700);
  }
  html.dark &:hover {
    background: linear-gradient(135deg, #232946 0%, #232946 100%);
    filter: none;
  }
`;

const InfoLabel = styled.div`
  font-size: 0.875rem;
  opacity: 0.9;
  margin-bottom: 0.25rem;
  html.dark & {
    color: var(--gray-300);
    opacity: 1;
  }
`;

const InfoValue = styled.div`
  font-size: 1.25rem;
  font-weight: 700;
  html.dark & {
    color: var(--gray-100);
  }
`;

const Controls = styled(motion.div)`
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border-radius: 20px;
  padding: 1.5rem;
  margin-bottom: 2rem;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: center;
  html.dark & {
    background: rgba(31, 41, 55, 0.95);
    box-shadow: 0 8px 32px rgba(0,0,0,0.4);
  }
`;

const Select = styled.select`
  padding: 0.75rem 1rem;
  border: 2px solid #e2e8f0;
  border-radius: 12px;
  font-size: 1rem;
  background: white;
  cursor: pointer;
  transition: all 0.3s ease;
  min-width: 150px;

  &:focus {
    outline: none;
    border-color: #667eea;
  }
  html.dark & {
    background: var(--gray-800);
    border-color: var(--gray-700);
    color: var(--gray-100);
  }
`;

const ActionButton = styled.button`
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  padding: 0.75rem 1.5rem;
  border-radius: 12px;
  cursor: pointer;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  transition: all 0.3s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 25px rgba(102, 126, 234, 0.4);
  }
  html.dark & {
    background: linear-gradient(135deg, #232946 0%, #232946 100%);
    color: var(--gray-100);
    border: 1px solid var(--gray-700);
  }
  html.dark &:hover {
    background: linear-gradient(135deg, #232946 0%, #232946 100%);
    filter: none;
  }
`;

const ChartsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2rem;

  @media (max-width: 1100px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`;

const ChartSection = styled.section`
  background: rgba(255, 255, 255, 0.88);
  border-radius: 20px;
  padding: 2rem;
  margin-bottom: 2rem;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
  html.dark & {
    background: rgba(31, 41, 55, 0.92);
  }
  @media (max-width: 600px) {
    padding: 1rem;
  }
`;

const ChartSectionTitle = styled.h2`
  color: #111827;
  font-size: 2rem;
  font-weight: 800;
  text-align: center;
  margin: 0 0 1.5rem;

  html.dark & {
    color: #fff;
  }
`;

const ChartCard = styled(motion.div)`
  background: rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(10px);
  border-radius: 20px;
  padding: 2rem;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  html.dark & {
    background: rgba(31, 41, 55, 0.35);
    box-shadow: 0 8px 24px rgba(0,0,0,0.3);
  }
`;

const ChartTitle = styled.h3`
  color: #111827;
  font-size: 1.5rem;
  font-weight: 700;
  margin-bottom: 1.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  html.dark & {
    color: #fff;
  }
`;

const ChartContainer = styled.div`
  position: relative;
  height: 360px;
  width: 100%;
  overflow-x: auto;
  @media (max-width: 768px) {
    height: 350px;
  }
`;

const LoadingSpinner = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  height: 200px;
  font-size: 1.2rem;
  color: #667eea;
`;

const NoDataMessage = styled.div`
  text-align: center;
  padding: 3rem;
  color: #718096;
  font-size: 1.1rem;
`;

const FileAnalysis = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isDarkMode } = useTheme();
  const [fileData, setFileData] = useState(null);
  const [analysisData, setAnalysisData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedChart, setSelectedChart] = useState('all');
  const [xAxis, setXAxis] = useState('');
  const [yAxis, setYAxis] = useState('');
  const [aggregation, setAggregation] = useState('sum');
  const [chartError, setChartError] = useState('');
  const analysisRequestId = useRef(0);

  const columns = useMemo(() => {
    return fileData?.headers || (fileData?.data?.[0] ? Object.keys(fileData.data[0]) : []);
  }, [fileData?.headers, fileData?.data]);

  const numericalColumns = useMemo(() => {
    return columns.filter(col => {
      const values = (fileData?.data || [])
        .map(row => row[col])
        .filter(value => value !== null && value !== undefined && String(value).trim() !== '');
      return values.length > 0 && values.every(value => (
        typeof value === 'number' && Number.isFinite(value)
      ) || (
        typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))
      ));
    });
  }, [columns, fileData?.data]);

  const generateAnalysis = useCallback(async () => {
    const requestId = ++analysisRequestId.current;
    if (!fileData?.data || !xAxis || !yAxis) {
      setAnalysisData(null);
      setChartError('');
      return;
    }

    const hasValue = value => value !== null && value !== undefined && String(value).trim() !== '';
    if (selectedChart === 'histogram' && !numericalColumns.includes(yAxis)) {
      setAnalysisData(null);
      setChartError('A histogram requires numeric values in the selected Y-axis column');
      return;
    }

    const usableRows = fileData.data.filter(row => hasValue(row[xAxis]) && hasValue(row[yAxis]));
    if (selectedChart !== 'histogram' && usableRows.length === 0) {
      setAnalysisData(null);
      setChartError('The selected columns contain no rows with usable values');
      return;
    }

    if (selectedChart === 'pie') {
      const pieGroups = new Map();
      usableRows.forEach(row => {
        const label = String(row[xAxis]).trim();
        const value = Number(row[yAxis]);
        const current = pieGroups.get(label) || { sum: 0, count: 0 };
        if (numericalColumns.includes(yAxis) && aggregation !== 'count') {
          current.sum += value;
          current.count += 1;
        } else {
          current.count += 1;
        }
        pieGroups.set(label, current);
      });
      const pieValues = Array.from(pieGroups.values()).map(group => (
        numericalColumns.includes(yAxis) && aggregation !== 'count'
          ? (aggregation === 'average' ? group.sum / group.count : group.sum)
          : group.count
      ));
      if (pieValues.some(value => value < 0)) {
        setAnalysisData(null);
        setChartError('Pie charts require non-negative values; choose a different chart type or aggregation');
        return;
      }
      if (pieValues.length === 0 || pieValues.every(value => value === 0)) {
        setAnalysisData(null);
        setChartError('Pie charts require at least one value greater than zero');
        return;
      }
    }

    try {
      setChartError('');
      setAnalysisData(null);
      const token = localStorage.getItem('token');
      const response = await axios.post(`${API_BASE_URL}/api/excel/${id}/analyze`, {
        xAxis,
        yAxis,
        chartType: selectedChart,
        aggregation
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (requestId === analysisRequestId.current) setAnalysisData(response.data);
    } catch (error) {
      if (requestId !== analysisRequestId.current) return;
      const message = error.response?.data?.error || 'Failed to generate chart';
      setAnalysisData(null);
      setChartError(message);
      if (!error.response || error.response.status >= 500) {
        console.error('Error generating analysis:', error);
      }
    }
  }, [fileData?.data, xAxis, yAxis, id, selectedChart, aggregation, numericalColumns]);

  useEffect(() => {
    if (fileData?.data) generateAnalysis();
  }, [fileData, generateAnalysis]);

  useEffect(() => {
    if (!fileData?.data?.length || columns.length === 0) return;
    if (!xAxis) setXAxis(columns[0]);
    if (!yAxis) {
      const preferredY = numericalColumns.find(column => column !== (xAxis || columns[0]));
      setYAxis(preferredY || columns.find(column => column !== (xAxis || columns[0])) || columns[0]);
    }
  }, [columns, fileData?.data, numericalColumns, xAxis, yAxis]);

  const fetchFileData = useCallback(async () => {
    if (!id) {
      toast.error('File ID is missing');
      navigate('/dashboard');
      return;
    }

    try {
      setLoading(true);
      setFileData(null);
      setXAxis('');
      setYAxis('');
      setAnalysisData(null);
      setChartError('');
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Please login to view files');
        navigate('/login');
        return;
      }

      const response = await axios.get(`${API_BASE_URL}/api/excel/${id}/data`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setFileData(response.data);
    } catch (error) {
      console.error('Error fetching file data:', error);
      if (error.response?.status === 401) {
        toast.error('Please login again');
        navigate('/login');
      } else if (error.response?.status === 404) {
        toast.error('File not found');
        navigate('/dashboard');
      } else {
        toast.error('Failed to load file data');
      }
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    fetchFileData();
  }, [fetchFileData]);

  const handleRefresh = () => {
    generateAnalysis();
  };

  const handleDownloadChartPdf = (chartType) => {
    if (!analysisData) return;
    
    const canvas = document.querySelector(`[data-chart="${chartType}"] canvas`);
    if (!canvas) {
      toast.error('Chart is not ready to download');
      return;
    }

    const chart = chartTypes.find(item => item.type === chartType);
    const chartData = getChartData(chartType);
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const chartWidth = 180;
    const chartHeight = Math.min(95, chartWidth * canvas.height / canvas.width);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(18);
    pdf.text(chart?.title || 'Chart Report', 15, 20);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    pdf.text(`Source: ${fileData?.filename || 'Excel file'}`, 15, 29);
    pdf.text(`${xAxis} vs ${yAxis}`, 15, 36);
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (pageWidth - chartWidth) / 2, 43, chartWidth, chartHeight);

    const tableStartY = 43 + chartHeight + 12;
    autoTable(pdf, {
      startY: tableStartY,
      head: [[xAxis, yAxis]],
      body: chartData.labels.map((label, index) => [label, chartData.datasets[0].data[index]]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [102, 126, 234] },
      margin: { left: 15, right: 15 }
    });

    pdf.save(`${fileData?.filename || 'chart'}-${chartType}-report.pdf`);
    toast.success('PDF report downloaded successfully');
  };

  const getChartData = (chartType) => {
    if (!analysisData) return null;

    const colors = [
      '#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe',
      '#43e97b', '#38f9d7', '#fa709a', '#fee140', '#a8edea', '#fed6e3'
    ];

    let labels = analysisData.labels || [];
    let datasets = (analysisData.datasets || []).map((dataset, index) => ({
      ...dataset,
      backgroundColor: chartType === 'line'
        ? 'rgba(102, 126, 234, 0.18)'
        : colors[index % colors.length],
      borderColor: chartType === 'line' ? '#667eea' : colors[index % colors.length],
      borderWidth: chartType === 'line' ? 3 : 1,
      tension: chartType === 'line' ? 0.35 : 0,
      fill: chartType === 'line',
      pointRadius: chartType === 'line' ? 3 : 0,
      pointHoverRadius: chartType === 'line' ? 6 : 0
    }));

    if (chartType === 'pie' && datasets[0]) {
      const sorted = labels.map((label, index) => ({
        label,
        value: datasets[0].data[index]
      })).sort((a, b) => b.value - a.value).slice(0, 20);
      labels = sorted.map(item => item.label);
      datasets = [{
        ...datasets[0],
        data: sorted.map(item => item.value),
        backgroundColor: sorted.map((_, index) => colors[index % colors.length]),
        borderColor: sorted.map((_, index) => colors[index % colors.length])
      }];
    }

    return {
      labels,
      datasets
    };
  };

  const getChartOptions = (title, chartType) => {
    const isPie = chartType === 'pie';
    const labelCount = analysisData?.labels?.length || 0;
    const shouldRotate = labelCount > 8;
    const textColor = isDarkMode ? '#f3f4f6' : '#2d3748';
    const gridColor = isDarkMode ? '#4b5563' : '#e2e8f0';
    const tickColor = isDarkMode ? '#d1d5db' : '#718096';

    const baseOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: isPie ? 'right' : 'top',
          labels: {
            font: {
              size: 12,
              weight: '600'
            },
            color: textColor,
            padding: 15,
            usePointStyle: isPie
          }
        },
        title: {
          display: true,
          text: title,
          font: {
            size: 16,
            weight: '700'
          },
          color: textColor,
          padding: { bottom: 20 }
        },
        tooltip: {
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          titleFont: { size: 13, weight: 'bold' },
          bodyFont: { size: 12 },
          padding: 10,
          cornerRadius: 8,
          callbacks: isPie ? {
            label: function(context) {
              const label = context.label || '';
              const value = context.parsed || 0;
              const total = context.dataset.data.reduce((a, b) => a + b, 0);
              const percentage = ((value / total) * 100).toFixed(1);
              return `${label}: ${value} (${percentage}%)`;
            }
          } : undefined
        }
      }
    };

    if (isPie) {
      return {
        ...baseOptions,
        plugins: {
          ...baseOptions.plugins,
          legend: {
            ...baseOptions.plugins.legend,
            position: 'right'
          }
        }
      };
    }

    return {
      ...baseOptions,
      scales: {
        y: {
          beginAtZero: true,
          grid: {
            color: gridColor,
            drawBorder: false
          },
          ticks: {
            color: tickColor,
            font: { size: 11 }
          }
        },
        x: {
          grid: {
            display: false
          },
          ticks: {
            color: tickColor,
            font: { size: shouldRotate ? 10 : 11 },
            maxRotation: shouldRotate ? 45 : 0,
            minRotation: shouldRotate ? 45 : 0,
            autoSkip: !shouldRotate,
            maxTicksLimit: shouldRotate ? 20 : undefined
          }
        }
      }
    };
  };

  const chartTypes = [
    {
      type: 'pie',
      title: 'Pie Chart',
      icon: <FiPieChart />,
      description: `${yAxis} Distribution`
    },
    {
      type: 'line',
      title: 'Line Chart',
      icon: <FiTrendingUp />,
      description: `${yAxis} Trend`
    },
    {
      type: 'bar',
      title: 'Bar Chart',
      icon: <FiBarChart2 />,
      description: `${yAxis} by ${xAxis}`
    },
    {
      type: 'histogram',
      title: 'Histogram',
      icon: <FiBarChart2 />,
      description: `Distribution of ${yAxis}`
    }
  ];

  const visibleCharts = selectedChart === 'all'
    ? chartTypes.filter(chart => chart.type !== 'histogram')
    : chartTypes.filter(chart => chart.type === selectedChart);
  const pieValues = analysisData?.datasets?.[0]?.data || [];
  const pieValuesValid = pieValues.length > 0 &&
    pieValues.every(value => value >= 0) && pieValues.some(value => value > 0);

  if (loading) {
    return (
      <AnalysisContainer>
        <Content>
          <LoadingSpinner>Loading analysis...</LoadingSpinner>
        </Content>
      </AnalysisContainer>
    );
  }

  return (
    <AnalysisContainer>
      <Content>
        <Header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <BackButton onClick={() => navigate('/dashboard')}>
            <FiArrowLeft /> Back to Dashboard
          </BackButton>
          
          <PageTitle>
            <FiBarChart2 />
            {fileData?.filename || 'File Analysis'}
          </PageTitle>

          <FileInfo>
            <InfoCard>
              <InfoLabel>Total Rows</InfoLabel>
              <InfoValue>{fileData?.data?.length || 0}</InfoValue>
            </InfoCard>
            <InfoCard>
              <InfoLabel>Columns</InfoLabel>
              <InfoValue>{columns.length}</InfoValue>
            </InfoCard>
            <InfoCard>
              <InfoLabel>File Size</InfoLabel>
              <InfoValue>{fileData?.size ? `${(fileData.size / 1024).toFixed(1)} KB` : 'N/A'}</InfoValue>
            </InfoCard>
          </FileInfo>
        </Header>

        <Controls
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          <Select
            value={selectedChart}
            onChange={(e) => setSelectedChart(e.target.value)}
            aria-label="Select chart type"
          >
            <option value="all">All Charts</option>
            <option value="pie">Pie Chart</option>
            <option value="line">Line Chart</option>
            <option value="bar">Bar Chart</option>
            <option value="histogram">Histogram</option>
          </Select>

          <Select
            value={xAxis}
            onChange={(e) => setXAxis(e.target.value)}
            aria-label="Select X-axis column"
          >
            <option value="">Select X-Axis</option>
            {columns.map(col => (
              <option key={col} value={col}>{col}</option>
            ))}
          </Select>

          <Select
            value={yAxis}
            onChange={(e) => setYAxis(e.target.value)}
            aria-label="Select Y-axis column"
          >
            <option value="">Select Y-Axis</option>
            {columns.map(col => (
              <option key={col} value={col}>{col}</option>
            ))}
          </Select>

          {numericalColumns.includes(yAxis) && selectedChart !== 'histogram' && (
            <Select
              value={aggregation}
              onChange={(e) => setAggregation(e.target.value)}
              aria-label="Select numeric aggregation"
            >
              <option value="sum">Sum</option>
              <option value="average">Average</option>
              <option value="count">Count</option>
            </Select>
          )}

          <ActionButton onClick={handleRefresh}>
            <FiRefreshCw /> Refresh
          </ActionButton>

        </Controls>
        {!fileData?.data?.length ? (
          <ChartCard
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            <NoDataMessage>
              This spreadsheet has column headers but no data rows. Add at least one populated row below the headers and upload it again to generate a chart.
            </NoDataMessage>
          </ChartCard>
        ) : xAxis && yAxis && analysisData ? (
          <ChartSection>
            <ChartSectionTitle>Generated Chart Output</ChartSectionTitle>
            <ChartsGrid>
              {visibleCharts.map((chart, index) => (
                <ChartCard
                  key={chart.type}
                  data-chart={chart.type}
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.4 + index * 0.1 }}
                >
                  <ChartContainer>
                    {chart.type === 'pie' && pieValuesValid && (
                      <Pie data={getChartData(chart.type)} options={getChartOptions(chart.description, chart.type)} />
                    )}
                    {chart.type === 'pie' && !pieValuesValid && (
                      <NoDataMessage>Pie charts need non-negative values and at least one positive value.</NoDataMessage>
                    )}
                    {chart.type === 'line' && (
                      <Line data={getChartData(chart.type)} options={getChartOptions(chart.description, chart.type)} />
                    )}
                    {chart.type === 'bar' && (
                      <Bar data={getChartData(chart.type)} options={getChartOptions(chart.description, chart.type)} />
                    )}
                    {chart.type === 'histogram' && (
                      <Bar data={getChartData(chart.type)} options={getChartOptions(chart.description, chart.type)} />
                    )}
                  </ChartContainer>

                  <ChartTitle>
                    {chart.icon}
                    {chart.title}
                  </ChartTitle>

                  {(chart.type !== 'pie' || pieValuesValid) && (
                    <ActionButton
                      onClick={() => handleDownloadChartPdf(chart.type)}
                      style={{ margin: '1rem auto 0' }}
                    >
                      <FiDownload /> Download {chart.title} PDF
                    </ActionButton>
                  )}
                </ChartCard>
              ))}
            </ChartsGrid>
          </ChartSection>
        ) : chartError ? (
          <ChartCard
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            <NoDataMessage>{chartError}</NoDataMessage>
          </ChartCard>
        ) : (
          <ChartCard
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            <NoDataMessage>
              Select X-Axis and Y-Axis columns to generate charts and analysis
            </NoDataMessage>
          </ChartCard>
        )}
      </Content>
    </AnalysisContainer>
  );
};

export default FileAnalysis; 