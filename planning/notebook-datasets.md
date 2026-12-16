# Open datasets for the extra-credit notebook

Researched 2026-12-15. Sizes and licences come from the DANDI, OSF and Figshare APIs. None of these has been loaded in JupyterLite yet, and it's untested whether the hosts allow downloads from inside a browser page. The safest route: convert one session offline to a small `.npz` or CSV and commit it next to the notebook. Only do that for a dataset whose licence allows redistribution.

| Dataset | Use | Licence | Size | Under 20 MB? |
|---|---|---|---|---|
| **Sargolini et al. 2006 grid cells**, [DANDI 000582](https://dandiarchive.org/dandiset/000582) | Rat entorhinal grid-cell spikes and position in open fields (NWB). Best fit for "rat in a box". | CC-BY-4.0 | 1.86 GB total; single sessions 4–19 MB | Yes, any one session |
| **MC_Maze_Small**, [DANDI 000140](https://dandiarchive.org/dandiset/000140) | Macaque M1/PMd spikes and hand kinematics during reaches. Direction tuning and population vector exercise. | CC-BY-4.0 | 29.9 MB | Yes, trim trials |
| **Pynapple head-direction session** (`Mouse32-140822.nwb`, [OSF](https://osf.io/tkzr7/)) | Mouse thalamus head-direction cells, believed to be the Peyrache 2015 data already on the syllabus. File not opened. | None stated; ask the Peyrache lab before redistributing | 36.6 MB | Yes, spikes and head angle only |
| **Gardner et al. 2022 toroidal grid data** ([Figshare](https://doi.org/10.6084/m9.figshare.16764508)) | Data release for the torus paper (contents not opened). | Not returned by the API; check the page | 320 MB zip | Plausible, untested |
| **Kavli/NTNU grid-cell files** ([page](https://www.ntnu.edu/kavli/research/grid-cell-data)) | Original Hafting 2005, Sargolini 2006 and other MATLAB spike and position files. | Informal: "use the data for whatever you want", cite the site | Up to 2 GB | Likely; the DANDI copy above is cleaner |

Not recommended: CRCNS hc-3, hc-11 and th-1. They are hundreds of GB, need a CRCNS account, and state no licence, so redistributing a subset would need permission.

Suggested default: simulated data from the course's own rat simulator for the core exercise, plus one Sargolini session (CC-BY) as the "real data" step.
