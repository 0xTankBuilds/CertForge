import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CertSelector } from "@/components/cert/cert-selector";
import { CertProvider } from "@/components/cert/cert-provider";

// Mock the fetch for /api/certifications
global.fetch = vi.fn().mockResolvedValue({
  json: () =>
    Promise.resolve({
      certifications: [
        { id: "1", code: "az-104", name: "Azure Administrator AZ-104", description: "Microsoft Certified" },
      ],
    }),
});

function renderWithProvider() {
  return render(
    <CertProvider>
      <CertSelector />
    </CertProvider>,
  );
}

describe("CertSelector", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    global.fetch = vi.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          certifications: [
            { id: "1", code: "az-104", name: "Azure Administrator AZ-104", description: "Microsoft Certified" },
          ],
        }),
    });
  });

  it("renders nothing while loading", () => {
    render(<CertSelector />);
    expect(screen.queryByText("AZ-104")).not.toBeInTheDocument();
  });

  it("renders cert code and opens dropdown", async () => {
    const user = userEvent.setup();
    renderWithProvider();

    // Wait for the cert code to appear (async fetch resolves)
    const trigger = await screen.findByText("AZ-104");
    expect(trigger).toBeInTheDocument();

    await user.click(trigger);
    expect(screen.getByText("Azure Administrator AZ-104")).toBeInTheDocument();
  });
});
