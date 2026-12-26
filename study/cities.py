"""The data set of each city: where it is, its two dates, and how it names each crime."""

RAPE_NIBRS = "in('11A','11B','11C')"
FRAUD_NIBRS = "in('26A','26B','26C','26D','26E','26F','26G')"


def like(column, *words):
    return " OR ".join(f"upper({column}) like '%{word}%'" for word in words)


# first: the first year that can be compared with the one before it. last: the last one with time to grow.
CITIES = {
    "New York": dict(
        domain="data.cityofnewyork.us", id="qgea-i56i", happened="cmplnt_fr_dt", reported="rpt_dt", first=2013, last=2024,
        crimes={"rape": "ky_cd='104'", "fraud": "ky_cd='112'", "robbery": "ky_cd='105'"}),
    "Los Angeles": dict(
        domain="data.lacity.org", id="2nrs-mtv8", happened="date_occ", reported="date_rptd", first=2021, last=2023,
        crimes={"rape": "crm_cd in('121','122','815','820','821')", "fraud": "crm_cd='354'", "robbery": "crm_cd in('210','220')"}),
    "Chicago": dict(
        domain="data.cityofchicago.org", id="ijzp-q8t2", happened="date", reported="to_floating_timestamp(:created_at,'UTC')", first=2016, last=2025,
        crimes={"rape": "primary_type in('CRIM SEXUAL ASSAULT','CRIMINAL SEXUAL ASSAULT')", "fraud": "primary_type='DECEPTIVE PRACTICE'", "robbery": "primary_type='ROBBERY'"}),
    "Seattle": dict(
        domain="cos-data.seattle.gov", id="tazs-3rd5", happened="offense_date", reported="report_date_time", first=2013, last=2025,
        crimes={"rape": f"nibrs_offense_code {RAPE_NIBRS}", "fraud": f"nibrs_offense_code {FRAUD_NIBRS}", "robbery": "nibrs_offense_code='120'"}),
    "Austin": dict(
        domain="datahub.austintexas.gov", id="fdj4-gpfu", happened="occ_date", reported="rep_date", first=2013, last=2025,
        crimes={"rape": like("crime_type", "RAPE", "SEXUAL ASSAULT"), "fraud": like("crime_type", "IDENTITY", "CREDIT CARD", "FRAUD"), "robbery": like("crime_type", "ROBBERY")}),
    "Colorado Springs": dict(
        domain="policedata.coloradosprings.gov", id="bc88-hemr", happened="occurredfromdate", reported="reporteddate", first=2017, last=2025,
        crimes={"rape": f"crimecode {RAPE_NIBRS}", "fraud": f"crimecode {FRAUD_NIBRS}", "robbery": "crimecode='120'"}),
    "Mesa": dict(
        domain="citydata.mesaaz.gov", id="t445-fism", happened="occurred_date", reported="report_date", first=2021, last=2025,
        crimes={"rape": like("offense_description", "RAPE", "SODOMY", "SEXUAL ASSAULT"), "fraud": like("offense_description", "IDENTITY", "FALSE PRETENSES", "CREDIT CARD"),
                "robbery": like("offense_description", "ROBBERY")}),
}
