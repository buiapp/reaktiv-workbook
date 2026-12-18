# /// script
# requires-python = ">=3.12"
# dependencies = [
#   "reaktiv>=0.25.0",
#   "reaktiv-workbook>=0.1.0",
#   "plotly",
# ]
# ///

"""A Reaktiv Workbook (Python format 2)."""

import math

from reaktiv import computed, field
from reaktiv_workbook import (
    Workbook,
    Worksheet,
    cell,
    markdown,
    workbook_config,
    worksheet,
)


class PlanetariumWorksheet(Worksheet["LivePresentationsWorkbook"]):
    tickets = cell(
        "A1",
        field(96),
        label="tickets",
        view={
            "widget": {
                "type": "range",
                "min": 0,
                "max": 120,
                "step": 1,
                "label": "Tickets sold",
            }
        },
    )

    @cell("B1", label="revenue")
    @computed
    def revenue(self):
        return self.tickets() * self.price()

    @cell("C1", label="profit_curve", view={"display": "rendered", "span": [3, 7]})
    @computed
    def profit_curve(self):
        import plotly.graph_objects as go

        margin = self.price() - self.per_guest()
        seats = list(range(self.capacity() + 1))
        fig = go.Figure()
        fig.add_scatter(
            x=seats, y=[n * margin - self.venue() for n in seats], mode="lines",
            line=dict(color="#6356cc", width=4),
            hovertemplate="%{x} tickets · €%{y:,.0f}<extra></extra>",
        )
        fig.add_hline(y=0, line_dash="dot", line_color="#536176")
        if self.break_even() <= self.capacity():
            fig.add_vline(x=self.break_even(), line_dash="dash", line_color="#107566",
                          annotation_text=f"Cover costs at {self.break_even()}", annotation_position="top left")
        fig.add_scatter(
            x=[self.tickets()], y=[self.profit()], mode="markers", marker=dict(size=17, color="#ea652e"),
            hovertemplate="Our plan · %{x} tickets · €%{y:,.0f}<extra></extra>",
        )
        fig.update_layout(
            template="plotly_white", paper_bgcolor="#ffffff", showlegend=False, height=385,
            font=dict(size=15),
            title=f"€{self.price()} per ticket · our plan in orange",
            xaxis_title="Tickets sold", yaxis_title="Profit (€)",
            xaxis_range=[-3, self.capacity() + 3], margin=dict(l=72, r=28, t=68, b=55),
        )
        return fig

    @cell("F1", label="showtime")
    @markdown
    def showtime(self):
        return """# One night under the stars

        Can we afford a private show at the planetarium?

        ```slide
        theme: custom
        custom: {"name":"Night sky","aspect":"16:9","background":"#0b1429","gradient":"#283458","accent":"#ffdc94","text":"#f5f7ff","footer":"Planetarium  /  One night under the stars","headingFont":"Georgia","padding":4}
        transition: fade
        animate: 2 slide-up after
        layout: title
        notes:
        **Ask for a show of hands.** Would you book a 120-seat dome for €1,200?
        Use the right arrow to advance. Try Fullscreen and switch themes in Slide settings.
        ```

        ---

        ## Set the ticket offer

        [Tickets sold: {{ self.tickets() }}](#sheet-input:tickets)

        [Ticket price (€): {{ self.price() }}](#sheet-input:price)

        We pay **€{{ self.venue() }}** for the dome and **€{{ self.per_guest() }}** per guest.

        At this price we need **{{ self.break_even() }} tickets** to cover costs. The dome seats {{ self.capacity() }}.

        ```slide
        layout: split
        transition: slide
        reactive: auto
        duration: 650
        notes:
        **Try a different offer**

        - Set sales to **70 tickets** at €18.
        - Ask for a prediction, then raise the price to **€21**.
        - Watch the break-even point change.

        Click the slide background after using a slider so the arrow keys change slides again.
        ```

        ---

        ## The box office

        **Attendance** → {{ self.tickets() }} / {{ self.capacity() }}

        **Ticket sales** → €{{ self.revenue() }}

        **Total costs** → €{{ self.costs() }}

        **Profit** → {{ self.balance() }}

        ```slide
        layout: dashboard
        reactive: highlight
        transition: wipe
        duration: 500
        animate: 3 fade-in click
        animate: 4 fade-in with
        animate: 5 scale-in after
        notes:
        Advance once to reveal sales, costs and then profit.
        Compare ticket sales with total costs. The venue fee stays fixed as attendance changes.
        ```

        ---

        # {{ self.balance() }}

        Profit for one night at **€{{ self.price() }}** per ticket

        ```slide
        layout: statement
        transition: zoom
        animate: 1 highlight click
        Pause here. If we sell 70 tickets at €18, we lose €150.
        ```

        ---

        {{ self.profit_curve() }}

        [Tickets sold: {{ self.tickets() }}](#sheet-input:tickets)

        ```slide
        layout: full
        reactive: auto
        duration: 450
        background: paper
        transition: push
        Hover along the line. The dotted line is zero profit. Can the two lines meet before the room fills?
        ```

        ---

        ## Should we book the dome?

        **{{ self.decision() }}**

        [Ticket price (€): {{ self.price() }}](#sheet-input:price)

        At {{ self.tickets() }} bookings our profit is **{{ self.balance() }}**.

        ```slide
        layout: default
        reactive: auto
        duration: 650
        transition: none
        animate: 4 appear click
        Try €12 to make even a sellout unprofitable. Then try €21 with 70 guests.
        Step back to see the chart move. Home returns to the opening slide.
        ```"""

    price = cell(
        "A2",
        field(18),
        label="price",
        view={
            "widget": {
                "type": "range",
                "min": 12,
                "max": 30,
                "step": 1,
                "label": "Ticket price (€)",
            }
        },
    )

    @cell("B2", label="costs")
    @computed
    def costs(self):
        return self.venue() + self.tickets() * self.per_guest()

    @cell("F2", label="tour")
    @markdown
    def tour(self):
        return """# Try the presenter

        Choose **Present**. This note uses headings to make slides automatically. Press **→** to continue.

        ```slide
        theme: ocean
        This note uses Ocean. Open Slide settings and switch to Paper or Graphite.
        ```

        ## Navigate the deck

        Use **←** and **→**, Space or Page Up and Page Down. **Home** and **End** jump to the first and last slides.

        Try **Fullscreen**. Escape can leave fullscreen first. **Exit** returns to the note.

        ## Rehearse a scenario

        [Tickets sold: {{ self.tickets() }}](#sheet-input:tickets)

        This slider changes the same bookings as the main presentation. Profit is now **{{ self.balance() }}**.

        Open **Speaker notes** below. Anyone watching your screen can see them too.

        ```slide
        reactive: auto
        duration: 600
        notes:
        Reset to **96 tickets** here and €18 on the next slide.
        Notice how this panel closes when you advance.
        ```

        ## Make it yours

        [Ticket price (€): {{ self.price() }}](#sheet-input:price)

        Use the gear to try a layout and theme. Those choices last for this session.

        To save your design, exit and open **One night under the stars** in **Edit → Slides**. Pick **Theme** to change the colors or **Animate** to make numbers count as you drag the slider."""

    venue = cell("A3", field(1200), label="venue")

    @cell("B3", label="profit")
    @computed
    def profit(self):
        return self.revenue() - self.costs()

    @cell("F3", label="brief")
    @markdown
    def brief(self):
        return """# Booking brief

        {{ self.tickets() }} guests at €{{ self.price() }} each. Expected profit **{{ self.balance() }}**.

        ```slide
        theme: paper
        Use this short Paper deck for a follow-up meeting. It reads the same live numbers.
        ```

        ## Cost check

        | Item | Amount |
        | --- | ---: |
        | Rental | €{{ self.venue() }} |
        | Guest costs | €{{ self.tickets() * self.per_guest() }} |
        | Ticket sales | €{{ self.revenue() }} |

        {{ self.decision() }}"""

    per_guest = cell("A4", field(3), label="per_guest")

    @cell("B4", label="break_even")
    @computed
    def break_even(self):
        import math
        return math.ceil(self.venue() / (self.price() - self.per_guest()))

    capacity = cell("A5", field(120), label="capacity")

    @cell("B5", label="balance")
    @computed
    def balance(self):
        return f"−€{-self.profit():,}" if self.profit() < 0 else f"€{self.profit():,}"

    @cell("B6", label="decision")
    @computed
    def decision(self):
        if self.break_even() > self.capacity():
            return "Even a sellout loses money. Raise the price or negotiate a lower rental fee."
        if self.profit() < 0:
            gap = self.break_even() - self.tickets()
            return f"Sell {gap} more ticket{'s' if gap != 1 else ''} to cover the costs."
        if self.profit() == 0:
            return "We just cover costs. Every extra booking gives us a cushion."
        return f"We can lose {self.tickets() - self.break_even()} bookings and still cover costs."


@workbook_config(
    {
        "formatVersion": 2,
        "name": "Live presentations",
        "layout": {"noteOrder": ["F1", "F2", "F3"]},
    }
)
class LivePresentationsWorkbook(Workbook):
    Planetarium = worksheet(PlanetariumWorksheet)


if __name__ == "__main__":
    from reaktiv_workbook.cli import main

    raise SystemExit(main([__file__]))
