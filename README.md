# Smart IV – Educational Simulation Prototype

## Requirements
- Node.js LTS
- VS Code

## Run in VS Code PowerShell
```powershell
cd smart-iv
npm install
npm run dev
```
Open the localhost URL printed by Vite (usually http://localhost:5173).

## Production build
```powershell
npm run build
```

## Included
- Real-time simulated fluid level and percentage
- Simulated drip-rate monitoring
- Remaining-time estimate using configured drop factor
- Warning / critical / flow interruption alerts
- Pattern-based possible flow interruption indication
- Multi-patient dashboard, search and add-patient form
- Analytics and simulated device connectivity
- Scenario controls: normal, slow, fast, no drops, offline and reconnect

## Important
This is a software demonstration using simulated data. It is not connected to real sensors and is not a medical device. Do not use it to make clinical decisions or direct patient treatment. Alert thresholds and flow logic are demonstration settings only.
