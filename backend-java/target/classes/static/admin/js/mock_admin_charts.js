document.addEventListener('DOMContentLoaded', () => {
  window.adminChartInstances = window.adminChartInstances || {};

  // 1. Adoptions – Stacked Bar
  if (document.getElementById('adoptionsChart')) {
    window.adminChartInstances['adoptionsChart'] = new Chart(document.getElementById('adoptionsChart'), {
      type: 'bar',
      data: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        datasets: [
          { label: 'Approved', data: [12, 19, 15, 25, 22, 30], backgroundColor: '#4ECDC4' },
          { label: 'Pending',  data: [5,  8,  4,  10,  6, 12], backgroundColor: '#FFE66D' },
          { label: 'Rejected', data: [2,  3,  1,   4,  3,  5], backgroundColor: '#FF6B6B' }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false,
        plugins: { title: { display: true, text: 'Monthly Adoption Status (Last 6 Months)', font: { size: 14, weight: '700' } } },
        scales: { x: { stacked: true }, y: { stacked: true } } }
    });
  }

  // 2. Adoption Requests – Horizontal Bar
  if (document.getElementById('adoptionRequestsChart')) {
    window.adminChartInstances['adoptionRequestsChart'] = new Chart(document.getElementById('adoptionRequestsChart'), {
      type: 'bar',
      data: {
        labels: ['Happy Paws', 'Rescue Me', 'Safe Haven', 'Furry Bros', 'City Shelter'],
        datasets: [{ label: 'Requests', data: [120, 95, 80, 65, 50],
          backgroundColor: ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981'] }]
      },
      options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: { title: { display: true, text: 'Top 5 Shelters by Requests', font: { size: 14, weight: '700' } } } }
    });
  }

  // 3. Bookings – Gauge + Line
  if (document.querySelector('#gaugeChart') && typeof ApexCharts !== 'undefined') {
    const gauge = new ApexCharts(document.querySelector('#gaugeChart'), {
      series: [76], chart: { id: 'gaugeChart', type: 'radialBar', height: 250 },
      plotOptions: { radialBar: { hollow: { size: '60%' }, dataLabels: { name: { show: true }, value: { fontSize: '24px' } } } },
      fill: { type: 'gradient', gradient: { shade: 'dark', type: 'horizontal',
        colorStops: [{ offset: 0, color: '#3498db' }, { offset: 100, color: '#2c3e50' }] } },
      labels: ['Occupancy']
    });
    gauge.render();
    window.adminChartInstances['gaugeChart'] = gauge;
  }
  if (document.getElementById('bookingLineChart')) {
    window.adminChartInstances['bookingLineChart'] = new Chart(document.getElementById('bookingLineChart'), {
      type: 'line',
      data: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        datasets: [{ label: 'Bookings', data: [12, 19, 15, 22, 30, 45, 38],
          borderColor: '#10b981', fill: true, backgroundColor: 'rgba(16, 185, 129, 0.1)', tension: 0.4 }]
      },
      options: { responsive: true, maintainAspectRatio: false,
        plugins: { title: { display: true, text: '7-Day Booking Trend' } } }
    });
  }

  // 4. Payments – Donut
  if (document.getElementById('paymentsChart')) {
    let paymentLabels = ['Cash', 'Card', 'Online', 'Bank Transfer', 'Other'];
    let paymentData = [30, 45, 15, 7, 3];
    
    const dataTag = document.getElementById('payment-method-data');
    if (dataTag) {
        try {
            const rawData = JSON.parse(dataTag.textContent);
            if (rawData.labels && rawData.data) {
                paymentLabels = rawData.labels;
                paymentData = rawData.data;
            }
        } catch (e) {
            console.error('Failed to parse payment logic');
        }
    }

    window.adminChartInstances['paymentsChart'] = new Chart(document.getElementById('paymentsChart'), {
      type: 'doughnut',
      data: {
        labels: paymentLabels,
        datasets: [{ data: paymentData,
          backgroundColor: ['#FF6B6B', '#4ECDC4', '#FFE66D', '#1A535C', '#FF9F1C', '#8b5cf6'], borderWidth: 0 }]
      },
      options: { 
          responsive: true, maintainAspectRatio: false,
          plugins: { 
              legend: { position: 'right' }, 
              title: { display: true, text: 'Payment Method Distribution' },
              tooltip: {
                  callbacks: {
                      label: function(context) {
                          let label = context.label || '';
                          if (label) {
                              label += ': ';
                          }
                          const value = context.raw || 0;
                          const total = context.chart._metasets[context.datasetIndex].total;
                          const percentage = total > 0 ? Math.round((value / total) * 100) + '%' : '0%';
                          label += value + ' (' + percentage + ')';
                          return label;
                      }
                  }
              }
          } 
       }
    });
  }

  // 5. Pets – Treemap
  if (document.querySelector('#petsTreemap') && typeof ApexCharts !== 'undefined') {
    const petsChart = new ApexCharts(document.querySelector('#petsTreemap'), {
      series: [{ data: [{ x: 'Dogs', y: 250 }, { x: 'Cats', y: 180 },
        { x: 'Rabbits', y: 45 }, { x: 'Birds', y: 30 }, { x: 'Other', y: 15 }] }],
      chart: { 
        id: 'petsTreemap', 
        type: 'treemap', 
        height: 290,
        events: {
          dataPointSelection: function(event, chartContext, config) {
            const dataPoint = config.w.config.series[config.seriesIndex]?.data[config.dataPointIndex];
            const name = dataPoint?.x || '';
            const map = { 'Dogs': 'dog', 'Cats': 'cat', 'Rabbits': 'rabbit', 'Birds': 'bird', 'Other': 'other' };
            const typeKey = map[name] || name.toLowerCase();
            window.top.location.href = `/admin/premium-pets/?pet_type=${typeKey}`;
          }
        }
      },
      colors: ['#3b82f6', '#ec4899', '#f59e0b', '#10b981', '#64748b'],
      plotOptions: { treemap: { distributed: true } },
      title: { text: 'Pets by Species (Click to Filter)' }
    });
    petsChart.render();
    window.adminChartInstances['petsTreemap'] = petsChart;
  }

  // 6. Products – Radar
  if (document.getElementById('productsRadar')) {
    window.adminChartInstances['productsRadar'] = new Chart(document.getElementById('productsRadar'), {
      type: 'radar',
      data: {
        labels: ['Sales', 'Stock', 'Returns', 'Reviews', 'Profit'],
        datasets: [
          { label: 'Food', data: [80, 90, 20, 85, 70], borderColor: '#FF00FF', backgroundColor: 'rgba(255,0,255,0.15)' },
          { label: 'Accessories', data: [60, 50, 40, 75, 90], borderColor: '#00FFFF', backgroundColor: 'rgba(0,255,255,0.15)' }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  // 7. Health Records – Timeline
  if (document.querySelector('#healthTimeline') && typeof ApexCharts !== 'undefined') {
    const healthChart = new ApexCharts(document.querySelector('#healthTimeline'), {
      series: [{ data: [
        { x: 'Bella - Rabies', y: [new Date('2026-04-15').getTime(), new Date('2026-04-16').getTime()], fillColor: '#FFB3BA' },
        { x: 'Max - Parvo',    y: [new Date('2026-04-20').getTime(), new Date('2026-04-21').getTime()], fillColor: '#C5E99B' },
        { x: 'Luna - Deworm',  y: [new Date('2026-04-25').getTime(), new Date('2026-04-26').getTime()], fillColor: '#B5EAD7' }
      ] }],
      chart: { id: 'healthTimeline', type: 'rangeBar', height: 270 },
      plotOptions: { bar: { horizontal: true } },
      xaxis: { type: 'datetime' },
      title: { text: 'Upcoming Vaccinations (Next 30 Days)' }
    });
    healthChart.render();
    window.adminChartInstances['healthTimeline'] = healthChart;
  }

  // 8. Reviews – Star Histogram
  if (document.getElementById('reviewsHistogram')) {
    window.adminChartInstances['reviewsHistogram'] = new Chart(document.getElementById('reviewsHistogram'), {
      type: 'bar',
      data: {
        labels: ['1 Star', '2 Stars', '3 Stars', '4 Stars', '5 Stars'],
        datasets: [{ label: 'Reviews', data: [5, 12, 35, 120, 350],
          backgroundColor: ['#A9A9A9', '#A9A9A9', '#A9A9A9', '#ffe066', '#FFD700'] }]
      },
      options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: { title: { display: true, text: 'Review Rating Distribution' } } }
    });
  }

  // 9. Shelters – Bubble Chart
  if (document.getElementById('shelterBubble')) {
    window.adminChartInstances['shelterBubble'] = new Chart(document.getElementById('shelterBubble'), {
      type: 'bubble',
      data: {
        labels: ['Happy Paws', 'Rescue Me', 'Safe Haven', 'Furry Bros', 'City Shelter'],
        datasets: [
          { label: 'Happy Paws',   data: [{ x: 120, y: 5000, r: 25 }], backgroundColor: 'rgba(255,165,0,0.7)' },
          { label: 'Rescue Me',    data: [{ x:  80, y: 3000, r: 15 }], backgroundColor: 'rgba(255,105,180,0.7)' },
          { label: 'City Shelter', data: [{ x: 150, y: 8000, r: 35 }], backgroundColor: 'rgba(147,112,219,0.7)' }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false,
        plugins: { title: { display: true, text: 'Bookings vs Revenue vs Pet Count' } },
        scales: { x: { title: { display: true, text: 'Total Bookings' } }, y: { title: { display: true, text: 'Revenue ($)' } } } }
    });
  }

  // 10. Services – Funnel
  if (document.querySelector('#servicesFunnel') && typeof ApexCharts !== 'undefined') {
    const servicesChart = new ApexCharts(document.querySelector('#servicesFunnel'), {
      series: [{ name: 'Count', data: [1500, 800, 450] }],
      chart: { id: 'servicesFunnel', type: 'bar', height: 270 },
      plotOptions: { bar: { horizontal: true, distributed: true } },
      colors: ['#7209B7', '#B5179E', '#F72585'],
      xaxis: { categories: ['Page Views', 'Bookings', 'Completed'] },
      title: { text: 'Service Conversion Funnel' }
    });
    servicesChart.render();
    window.adminChartInstances['servicesFunnel'] = servicesChart;
  }

  // 11. Staff – Radial
  if (document.querySelector('#staffRadial') && typeof ApexCharts !== 'undefined') {
    const staffChart = new ApexCharts(document.querySelector('#staffRadial'), {
      series: [85, 72], chart: { id: 'staffRadial', type: 'radialBar', height: 290 },
      plotOptions: { radialBar: { startAngle: -90, endAngle: 90, track: { background: '#f0f4f8' } } },
      fill: { colors: ['#50C878', '#98FB98'] }, labels: ['Staff Active', 'Sellers Active']
    });
    staffChart.render();
    window.adminChartInstances['staffRadial'] = staffChart;
  }

  // 12. Users – Role Bar
  if (document.getElementById('usersRoleChart')) {
    window.adminChartInstances['usersRoleChart'] = new Chart(document.getElementById('usersRoleChart'), {
      type: 'bar',
      data: {
        labels: ['Pet Owners', 'Sellers', 'Shelter Staff', 'Admins'],
        datasets: [{ label: 'Registrations', data: [5000, 300, 150, 12],
          backgroundColor: ['#BBDEFB', '#64B5F6', '#1976D2', '#0D47A1'] }]
      },
      options: { responsive: true, maintainAspectRatio: false,
        plugins: { title: { display: true, text: 'Users by Role' } } }
    });
  }

  // 13. Groups – VisNetwork
  if (document.getElementById('groupNetwork') && typeof vis !== 'undefined') {
    const nodes = new vis.DataSet([
      { id: 1, label: 'Alice',   color: '#f56565' }, { id: 2, label: 'Bob',     color: '#48bb78' },
      { id: 3, label: 'Charlie', color: '#4299e1' }, { id: 4, label: 'David',   color: '#ecc94b' },
      { id: 5, label: 'Eve',     color: '#9F7AEA' }, { id: 6, label: 'Frank',   color: '#FC8181' }
    ]);
    const edges = new vis.DataSet([
      { from: 1, to: 2 }, { from: 1, to: 3 }, { from: 2, to: 4 },
      { from: 3, to: 4 }, { from: 4, to: 5 }, { from: 5, to: 6 }, { from: 1, to: 6 }
    ]);
    const network = new vis.Network(document.getElementById('groupNetwork'), { nodes, edges }, { physics: { stabilization: true } });
    window.adminChartInstances['groupNetwork'] = network;
  }

  // 14. Notifications – Sparklines
  if (document.querySelector('#spark1') && typeof ApexCharts !== 'undefined') {
    const mk = (id, color, data) => {
      const chart = new ApexCharts(document.querySelector(`#${id}`), {
        chart: { id: id, type: 'line', height: 60, sparkline: { enabled: true } },
        stroke: { curve: 'smooth', width: 2 }, colors: [color],
        series: [{ data }]
      });
      chart.render();
      window.adminChartInstances[id] = chart;
    };
    mk('spark1', '#E63946', [47, 45, 54, 38, 56, 24, 65]);
    mk('spark2', '#2A9D8F', [12, 14,  2, 47, 42, 15, 47]);
    mk('spark3', '#F4A261', [92, 95, 98, 93, 97, 90, 96]);
  }
});
