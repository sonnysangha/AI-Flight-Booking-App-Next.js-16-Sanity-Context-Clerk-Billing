import { LaunchIcon } from "@sanity/icons/Launch";
import type { NavbarProps } from "sanity";
import { useWorkspace } from "sanity";
import { styled } from "styled-components";
import { AeroDeskStudioIcon } from "./AeroDeskStudioIcon";

const NavbarFrame = styled.div`
  color: #fffaf2;
  background: #111b22;
`;

const OperationsRail = styled.div`
  display: flex;
  min-height: 38px;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 0 12px;
  border-bottom: 1px solid #2d3a42;
  background: #111b22;

  @media (max-width: 600px) {
    gap: 8px;
    padding-inline: 8px;
  }
`;

const Brand = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 9px;

  svg {
    width: 20px;
    height: 20px;
    flex: 0 0 auto;
  }
`;

const BrandCopy = styled.span`
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 8px;
  white-space: nowrap;

  strong {
    color: #fffaf2;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.11em;
  }

  small {
    overflow: hidden;
    color: #96a5ad;
    font-size: 10px;
    font-weight: 650;
    letter-spacing: 0.08em;
    text-overflow: ellipsis;
    text-transform: uppercase;
  }

  @media (max-width: 600px) {
    small {
      display: none;
    }
  }
`;

const Operations = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;

  @media (max-width: 600px) {
    gap: 4px;
  }
`;

const Dataset = styled.span`
  display: inline-flex;
  min-height: 24px;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  border: 1px solid #3b4952;
  border-radius: 3px;
  color: #c6d0d5;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 9px;
  font-weight: 740;
  letter-spacing: 0.08em;
  text-transform: uppercase;

  &::before {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #69d6a5;
    box-shadow: 0 0 0 3px rgba(105, 214, 165, 0.1);
    content: "";
  }
`;

const SiteLink = styled.a`
  display: inline-flex;
  min-height: 28px;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  border-radius: 3px;
  color: #fffaf2;
  font-size: 10px;
  font-weight: 720;
  text-decoration: none;

  svg {
    width: 14px;
    height: 14px;
    color: #ff8063;
  }

  &:hover {
    background: #26343d;
  }

  &:focus-visible {
    outline: 2px solid #ff8063;
    outline-offset: 2px;
  }

  @media (max-width: 600px) {
    padding-inline: 7px;

    span {
      display: none;
    }
  }
`;

const DefaultNavbar = styled.div`
  background: #111b22;
`;

export function AeroDeskStudioNavbar(props: NavbarProps) {
  const { dataset } = useWorkspace();

  return (
    <NavbarFrame>
      <OperationsRail>
        <Brand>
          <AeroDeskStudioIcon />
          <BrandCopy>
            <strong>AERODESK</strong>
            <small>Flight operations control</small>
          </BrandCopy>
        </Brand>

        <Operations>
          <Dataset>{dataset}</Dataset>
          <SiteLink href="/" target="_blank" rel="noopener noreferrer">
            <span>Open booking site</span>
            <LaunchIcon />
          </SiteLink>
        </Operations>
      </OperationsRail>
      <DefaultNavbar>{props.renderDefault(props)}</DefaultNavbar>
    </NavbarFrame>
  );
}
